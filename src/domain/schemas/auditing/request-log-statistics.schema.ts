import { z } from 'zod';

import {
    REQUEST_LOG_STATISTICS_INTERVAL,
    type RequestLogStatisticsInterval,
} from '../../types/auditing/request-log-statistics-interval.type.ts';
import { IdSchema } from '../id.schema.ts';

export const RequestLogStatisticsIntervalSchema = z.enum(REQUEST_LOG_STATISTICS_INTERVAL);
export const REQUEST_LOG_STATISTICS_INTERVAL_MS = {
    [REQUEST_LOG_STATISTICS_INTERVAL.MINUTE]: 60_000,
    [REQUEST_LOG_STATISTICS_INTERVAL.HOUR]: 3_600_000,
    [REQUEST_LOG_STATISTICS_INTERVAL.DAY]: 86_400_000,
} as const satisfies Record<RequestLogStatisticsInterval, number>;
export const MAX_REQUEST_LOG_STATISTICS_BUCKETS = 10_000;

export const RequestLogStatisticsQuerySchema = z
    .object({
        dateFrom: z.date().optional(),
        dateTo: z.date().optional(),
        interval: RequestLogStatisticsIntervalSchema.default(REQUEST_LOG_STATISTICS_INTERVAL.HOUR),
    })
    .superRefine(({ dateFrom, dateTo, interval }, context) => {
        if (dateFrom === undefined || dateTo === undefined) return;
        if (dateFrom >= dateTo) {
            context.addIssue({
                code: 'custom',
                path: ['dateTo'],
                message: 'dateTo must be after dateFrom',
            });
            return;
        }
        const step = REQUEST_LOG_STATISTICS_INTERVAL_MS[interval];
        const buckets =
            Math.floor((dateTo.getTime() - 1) / step) - Math.floor(dateFrom.getTime() / step) + 1;
        if (buckets > MAX_REQUEST_LOG_STATISTICS_BUCKETS) {
            context.addIssue({
                code: 'custom',
                path: ['dateTo'],
                message: `The period must contain at most ${MAX_REQUEST_LOG_STATISTICS_BUCKETS} time-series buckets`,
            });
        }
    });

const count = z.number().int().nonnegative();
const rate = z.number().nonnegative();
const groupCounts = z.object({ totalRequests: count, percentage: rate.max(100) });

export const RequestLogStatisticsDTOSchema = z.object({
    period: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }),
    overview: z.object({
        totalRequests: count,
        uniqueRequestIds: count,
        uniqueApplications: count,
        uniqueEndpoints: count,
        uniqueActions: count,
        requestsWithApplication: count,
        requestsWithoutApplication: count,
    }),
    byMethod: z.object({
        GET: count,
        POST: count,
        PUT: count,
        PATCH: count,
        DELETE: count,
        HEAD: count,
        OPTIONS: count,
        // Preserve the API's other supported methods when present in the selected period.
        TRACE: count.optional(),
        QUERY: count.optional(),
    }),
    byEndpoint: z.array(groupCounts.extend({ endpoint: z.string() })),
    byAction: z.array(groupCounts.extend({ action: z.string() })),
    byApplication: z.array(groupCounts.extend({ applicationId: IdSchema })),
    traffic: z.object({
        averageRequestsPerSecond: rate,
        averageRequestsPerMinute: rate,
        averageRequestsPerHour: rate,
        peakRequestsPerMinute: count,
        peakRequestsPerHour: count,
    }),
    requestDetails: z.object({
        withBody: count,
        withoutBody: count,
        withQueryParams: count,
        withoutQueryParams: count,
        withPathParams: count,
        withoutPathParams: count,
    }),
    timeSeries: z.object({
        interval: RequestLogStatisticsIntervalSchema,
        data: z.array(z.object({ timestamp: z.iso.datetime(), totalRequests: count })),
    }),
    generatedAt: z.iso.datetime(),
});

export const RequestLogStatisticsAggregationSchema = RequestLogStatisticsDTOSchema.omit({
    period: true,
    generatedAt: true,
});

export type RequestLogStatisticsQuery = z.output<typeof RequestLogStatisticsQuerySchema>;
export type RequestLogStatisticsAggregation = z.output<
    typeof RequestLogStatisticsAggregationSchema
>;
export type RequestLogStatisticsDTOData = z.output<typeof RequestLogStatisticsDTOSchema>;
