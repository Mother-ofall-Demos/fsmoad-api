import { z } from 'zod';

import {
    RequestLogStatisticsIntervalSchema,
    RequestLogStatisticsQuerySchema,
} from '../../domain/schemas/auditing/request-log-statistics.schema.ts';
import { REQUEST_LOG_STATISTICS_INTERVAL } from '../../domain/types/auditing/request-log-statistics-interval.type.ts';

export const RequestLogStatisticsQueryStringSchema = z
    .object({
        dateFrom: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
            description:
                'Inclusive timestamp bound. Defaults to UTC midnight today, or 24 hours before dateTo when only dateTo is supplied.',
        }),
        dateTo: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
            description: 'Exclusive timestamp bound. Defaults to 24 hours after dateFrom.',
        }),
        interval: RequestLogStatisticsIntervalSchema.default(
            REQUEST_LOG_STATISTICS_INTERVAL.HOUR
        ).meta({
            description:
                'UTC calendar interval for the time series, including zero-count buckets. At most 10000 buckets per period.',
        }),
    })
    .superRefine((query, context) => {
        const parsed = RequestLogStatisticsQuerySchema.safeParse(query);
        if (!parsed.success) {
            for (const issue of parsed.error.issues) context.addIssue({ ...issue });
        }
    })
    .meta({
        id: 'GetRequestLogStatisticsRequestQuerySchema',
        description: 'Period and time-series interval for global request audit statistics',
    });
