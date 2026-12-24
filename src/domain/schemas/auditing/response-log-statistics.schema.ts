import { z } from 'zod';

import { HTTP_METHODS } from '../../types/auditing/http-method.type.ts';
import { RESPONSE_CATEGORY } from '../../types/auditing/response/response-category.type.ts';
import { RESPONSE_LEVEL } from '../../types/auditing/response/response-level.type.ts';
import { NonnegativeIntegerStringSchema } from '../nonnegative-integer.schema.ts';

export const ResponseLogStatisticsQuerySchema = z
    .object({ dateFrom: z.date().optional(), dateTo: z.date().optional() })
    .refine(
        ({ dateFrom, dateTo }) =>
            dateFrom === undefined || dateTo === undefined || dateFrom < dateTo,
        {
            path: ['dateTo'],
            message: 'dateTo must be after dateFrom',
        }
    );

const count = z.number().int().nonnegative();
const measurement = z.number().nonnegative();

export const ResponseLogStatisticsDTOSchema = z.object({
    period: z.object({ from: z.iso.datetime(), to: z.iso.datetime() }),
    totalLogs: count,
    byLevel: z.record(z.enum(RESPONSE_LEVEL), count),
    byCategory: z.record(z.enum(RESPONSE_CATEGORY), count),
    http: z.object({
        totalRequests: count,
        successfulRequests: count,
        redirectedRequests: count,
        clientErrors: count,
        serverErrors: count,
        errorRate: measurement.max(100),
        byMethod: z.record(z.enum(HTTP_METHODS), count),
        byStatusCode: z.record(z.string(), count),
        responseTime: z.object({
            average: measurement,
            min: measurement,
            max: measurement,
            p50: measurement,
            p95: measurement,
            p99: measurement,
        }),
    }),
    storage: z.object({
        totalBytesReceived: NonnegativeIntegerStringSchema,
        totalBytesSent: NonnegativeIntegerStringSchema,
    }),
    generatedAt: z.iso.datetime(),
});

export const ResponseLogStatisticsAggregationSchema = ResponseLogStatisticsDTOSchema.omit({
    period: true,
    generatedAt: true,
});

export type ResponseLogStatisticsQuery = z.output<typeof ResponseLogStatisticsQuerySchema>;
export type ResponseLogStatisticsAggregation = z.output<
    typeof ResponseLogStatisticsAggregationSchema
>;
export type ResponseLogStatisticsDTOData = z.output<typeof ResponseLogStatisticsDTOSchema>;
