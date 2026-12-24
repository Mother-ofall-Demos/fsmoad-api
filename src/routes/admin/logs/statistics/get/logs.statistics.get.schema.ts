import { RequestLogStatisticsQueryStringSchema } from '../../../../../api/schemas/request-log-statistics.schema.ts';
import { LogStatisticsDTOSchema } from '../../../../../domain/schemas/auditing/log-statistics.schema.ts';

export const GetLogStatisticsRequestQuerySchema = RequestLogStatisticsQueryStringSchema.meta({
    id: 'GetLogStatisticsRequestQuerySchema',
    description:
        'Shared period for request and response statistics, with a request time-series interval',
});

export const GetLogStatisticsResponseSchema = LogStatisticsDTOSchema.meta({
    id: 'GetLogStatisticsResponseSchema',
    description: 'Complete request and response audit statistics for the same period',
});
