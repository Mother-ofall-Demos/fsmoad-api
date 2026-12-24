import { z } from 'zod';

import { ResponseLogStatisticsQuerySchema } from '../../domain/schemas/auditing/response-log-statistics.schema.ts';

export const ResponseLogStatisticsQueryStringSchema = z
    .object({
        dateFrom: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
            description:
                'Inclusive timestamp bound. Defaults to UTC midnight today, or 24 hours before dateTo when only dateTo is supplied.',
        }),
        dateTo: z.iso.datetime({ offset: true }).pipe(z.coerce.date()).optional().meta({
            description: 'Exclusive timestamp bound. Defaults to 24 hours after dateFrom.',
        }),
    })
    .superRefine((query, context) => {
        const parsed = ResponseLogStatisticsQuerySchema.safeParse(query);
        if (!parsed.success) {
            for (const issue of parsed.error.issues) context.addIssue({ ...issue });
        }
    })
    .meta({
        id: 'GetResponseLogStatisticsRequestQuerySchema',
        description: 'Period for global response audit statistics',
    });
