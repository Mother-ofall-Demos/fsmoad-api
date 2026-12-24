/**
 * The table identifier must be quoted by Sequelize; all query values are bound separately.
 *
 * We are using SQL query instead of TypeScript processing for performance and flexibility.
 * In case of multiple queries within the same transaction, the effort of the db will be increased.
 * This query is designed to provide aggregated statistics for request logs efficiently - Persistence level.
 *
 * We are not putting any business logic in this query; it is purely for data aggregation at the persistence level.
 *
 * We are not putting inside directly the values of the variables ($dateFrom, $dateTo, $interval);
 * they are bound separately to prevent SQL injection and ensure proper query execution.
 * (avoiding SQL injections)
 */
export function createRequestLogStatisticsQuery(table: string): string {
    return `
        WITH filtered AS MATERIALIZED (
            SELECT "requestId", "applicationId", endpoint, action, method,
                "timestamp" AT TIME ZONE 'UTC' AS utc_timestamp,
                COALESCE(details->'body', 'null'::jsonb) NOT IN ('null'::jsonb, '{}'::jsonb, '[]'::jsonb) AS has_body,
                COALESCE(details->'queryParams', 'null'::jsonb) NOT IN ('null'::jsonb, '{}'::jsonb, '[]'::jsonb) AS has_query,
                COALESCE(details->'pathParams', 'null'::jsonb) NOT IN ('null'::jsonb, '{}'::jsonb, '[]'::jsonb) AS has_path
            FROM ${table}
            WHERE "timestamp" >= $dateFrom::timestamptz AND "timestamp" < $dateTo::timestamptz
        ), summary AS (
            SELECT COUNT(*) AS total,
                COUNT(DISTINCT "requestId") AS unique_requests,
                COUNT(DISTINCT "applicationId") AS unique_applications,
                COUNT(DISTINCT endpoint) AS unique_endpoints,
                COUNT(DISTINCT action) AS unique_actions,
                COUNT("applicationId") AS with_application,
                COUNT(*) FILTER (WHERE has_body) AS with_body,
                COUNT(*) FILTER (WHERE has_query) AS with_query,
                COUNT(*) FILTER (WHERE has_path) AS with_path
            FROM filtered
        ), methods AS (
            SELECT method, COUNT(*) AS total FROM filtered GROUP BY method
        ), endpoints AS (
            SELECT endpoint, COUNT(*) AS total FROM filtered GROUP BY endpoint
        ), actions AS (
            SELECT action, COUNT(*) AS total FROM filtered GROUP BY action
        ), applications AS (
            SELECT "applicationId", COUNT(*) AS total FROM filtered
            WHERE "applicationId" IS NOT NULL GROUP BY "applicationId"
        ), minutes AS (
            SELECT date_trunc('minute', utc_timestamp) AS bucket, COUNT(*) AS total
            FROM filtered GROUP BY bucket
        ), hours AS (
            SELECT date_trunc('hour', bucket) AS bucket, SUM(total) AS total
            FROM minutes GROUP BY date_trunc('hour', bucket)
        ), series AS (
            SELECT date_trunc($interval::text, utc_timestamp) AS bucket, COUNT(*) AS total
            FROM filtered GROUP BY bucket
        ), buckets AS (
            SELECT bucket FROM generate_series(
                date_trunc($interval::text, $dateFrom::timestamptz AT TIME ZONE 'UTC'),
                $dateTo::timestamptz AT TIME ZONE 'UTC',
                ('1 ' || $interval::text)::interval
            ) AS bucket
            WHERE bucket < $dateTo::timestamptz AT TIME ZONE 'UTC'
        )
        SELECT jsonb_build_object(
            'overview', jsonb_build_object(
                'totalRequests', total,
                'uniqueRequestIds', unique_requests,
                'uniqueApplications', unique_applications,
                'uniqueEndpoints', unique_endpoints,
                'uniqueActions', unique_actions,
                'requestsWithApplication', with_application,
                'requestsWithoutApplication', total - with_application
            ),
            'byMethod', '{"GET":0,"POST":0,"PUT":0,"PATCH":0,"DELETE":0,"HEAD":0,"OPTIONS":0,"TRACE":0,"QUERY":0}'::jsonb ||
                COALESCE((SELECT jsonb_object_agg(method, total) FROM methods), '{}'::jsonb),
            'byEndpoint', COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'endpoint', endpoint, 'totalRequests', endpoints.total,
                    'percentage', ROUND(100.0 * endpoints.total / summary.total, 2)
                ) ORDER BY endpoints.total DESC, endpoint ASC) FROM endpoints
            ), '[]'::jsonb),
            'byAction', COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'action', action, 'totalRequests', actions.total,
                    'percentage', ROUND(100.0 * actions.total / summary.total, 2)
                ) ORDER BY actions.total DESC, action ASC) FROM actions
            ), '[]'::jsonb),
            'byApplication', COALESCE((
                SELECT jsonb_agg(jsonb_build_object(
                    'applicationId', "applicationId", 'totalRequests', applications.total,
                    'percentage', ROUND(100.0 * applications.total / summary.total, 2)
                ) ORDER BY applications.total DESC, "applicationId" ASC) FROM applications
            ), '[]'::jsonb),
            'traffic', jsonb_build_object(
                'averageRequestsPerSecond', ROUND(total / EXTRACT(EPOCH FROM ($dateTo::timestamptz - $dateFrom::timestamptz)), 4),
                'averageRequestsPerMinute', ROUND(total * 60 / EXTRACT(EPOCH FROM ($dateTo::timestamptz - $dateFrom::timestamptz)), 2),
                'averageRequestsPerHour', ROUND(total * 3600 / EXTRACT(EPOCH FROM ($dateTo::timestamptz - $dateFrom::timestamptz)), 2),
                'peakRequestsPerMinute', COALESCE((SELECT MAX(total) FROM minutes), 0),
                'peakRequestsPerHour', COALESCE((SELECT MAX(total) FROM hours), 0)
            ),
            'requestDetails', jsonb_build_object(
                'withBody', with_body,
                'withoutBody', total - with_body,
                'withQueryParams', with_query,
                'withoutQueryParams', total - with_query,
                'withPathParams', with_path,
                'withoutPathParams', total - with_path
            ),
            'timeSeries', jsonb_build_object(
                'interval', $interval::text,
                'data', (SELECT jsonb_agg(jsonb_build_object(
                    'timestamp', to_char(buckets.bucket, 'YYYY-MM-DD"T"HH24:MI:SS.MS"Z"'),
                    'totalRequests', COALESCE(series.total, 0)
                ) ORDER BY buckets.bucket ASC)
                FROM buckets LEFT JOIN series USING (bucket))
            )
        ) AS statistics FROM summary
    `;
}
