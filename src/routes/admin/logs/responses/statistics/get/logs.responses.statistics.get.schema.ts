import { ResponseLogStatisticsDTOSchema } from '../../../../../../domain/schemas/auditing/response-log-statistics.schema.ts';

export const GetResponseLogStatisticsResponseSchema = ResponseLogStatisticsDTOSchema.meta({
    id: 'GetResponseLogStatisticsResponseSchema',
    description: 'Global response log counts, HTTP performance and storage statistics',
});

export { ResponseLogStatisticsQueryStringSchema as GetResponseLogStatisticsRequestQuerySchema } from '../../../../../../api/schemas/response-log-statistics.schema.ts';
