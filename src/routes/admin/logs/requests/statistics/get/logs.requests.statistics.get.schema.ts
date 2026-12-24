import { RequestLogStatisticsDTOSchema } from '../../../../../../domain/schemas/auditing/request-log-statistics.schema.ts';

export const GetRequestLogStatisticsResponseSchema = RequestLogStatisticsDTOSchema.meta({
    id: 'GetRequestLogStatisticsResponseSchema',
    description:
        'Request audit statistics across all applications, including requests without an application',
});

export { RequestLogStatisticsQueryStringSchema as GetRequestLogStatisticsRequestQuerySchema } from '../../../../../../api/schemas/request-log-statistics.schema.ts';
