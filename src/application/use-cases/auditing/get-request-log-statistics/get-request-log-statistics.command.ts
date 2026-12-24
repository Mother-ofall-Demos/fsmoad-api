import type { RequestLogStatisticsQuery } from '../../../../domain/schemas/auditing/request-log-statistics.schema.ts';
import type { RequestLogStatisticsInterval } from '../../../../domain/types/auditing/request-log-statistics-interval.type.ts';

export type GetRequestLogStatisticsCommand = Omit<RequestLogStatisticsQuery, 'interval'> & {
    interval?: RequestLogStatisticsInterval;
};
