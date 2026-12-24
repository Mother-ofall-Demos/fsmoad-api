import { HTTP_METHODS } from '../../../../domain/types/auditing/http-method.type.ts';

/** The table identifier is quoted by Sequelize; date bounds are bound separately. */
export function createResponseLogStatisticsQuery(table: string): string {
    const methodDefaults = JSON.stringify(
        Object.fromEntries(Object.values(HTTP_METHODS).map((method) => [method, 0]))
    );

    return `
        WITH filtered AS MATERIALIZED (
            SELECT level, method, "statusCode", "responseTime", "contentLength"
            FROM ${table}
            WHERE "timestamp" >= $dateFrom::timestamptz AND "timestamp" < $dateTo::timestamptz
        ), levels AS (
            SELECT level, COUNT(*) AS total FROM filtered GROUP BY level
        ), methods AS (
            SELECT method, COUNT(*) AS total FROM filtered GROUP BY method
        ), statuses AS (
            SELECT "statusCode"::text AS status, COUNT(*) AS total FROM filtered GROUP BY "statusCode"
        ), summary AS (
            SELECT COUNT(*) AS total,
                COUNT(*) FILTER (WHERE "statusCode" >= 200 AND "statusCode" < 300) AS successful,
                COUNT(*) FILTER (WHERE "statusCode" >= 300 AND "statusCode" < 400) AS redirected,
                COUNT(*) FILTER (WHERE "statusCode" >= 400 AND "statusCode" < 500) AS client_errors,
                COUNT(*) FILTER (WHERE "statusCode" >= 500) AS server_errors,
                COALESCE(AVG("responseTime"), 0) AS average_time,
                COALESCE(MIN("responseTime"), 0) AS min_time,
                COALESCE(MAX("responseTime"), 0) AS max_time,
                TRUNC(COALESCE(SUM("contentLength"), 0))::text AS bytes_sent,
                percentile_cont(ARRAY[0.50, 0.95, 0.99]) WITHIN GROUP (ORDER BY "responseTime") AS percentiles
            FROM filtered
        )
        SELECT jsonb_build_object(
            'totalLogs', total,
            'byLevel', '{"trace":0,"debug":0,"info":0,"warn":0,"error":0,"fatal":0}'::jsonb ||
                COALESCE((SELECT jsonb_object_agg(level, total) FROM levels), '{}'::jsonb),
            'byCategory', jsonb_build_object('access', total, 'operational', 0, 'audit', 0),
            'http', jsonb_build_object(
                'totalRequests', total,
                'successfulRequests', successful,
                'redirectedRequests', redirected,
                'clientErrors', client_errors,
                'serverErrors', server_errors,
                'errorRate', COALESCE(ROUND(100.0 * (client_errors + server_errors) / NULLIF(total, 0), 2), 0),
                'byMethod', '${methodDefaults}'::jsonb ||
                    COALESCE((SELECT jsonb_object_agg(method, total) FROM methods), '{}'::jsonb),
                'byStatusCode', COALESCE((SELECT jsonb_object_agg(status, total) FROM statuses), '{}'::jsonb),
                'responseTime', jsonb_build_object(
                    'average', ROUND(average_time::numeric, 2),
                    'min', min_time,
                    'max', max_time,
                    'p50', COALESCE(ROUND(percentiles[1]::numeric, 2), 0),
                    'p95', COALESCE(ROUND(percentiles[2]::numeric, 2), 0),
                    'p99', COALESCE(ROUND(percentiles[3]::numeric, 2), 0)
                )
            ),
            'storage', jsonb_build_object('totalBytesReceived', '0'::text, 'totalBytesSent', bytes_sent)
        ) AS statistics FROM summary
    `;
}
