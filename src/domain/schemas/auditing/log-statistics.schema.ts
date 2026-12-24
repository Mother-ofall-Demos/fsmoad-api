import { z } from 'zod';

import { RequestLogStatisticsDTOSchema } from './request-log-statistics.schema.ts';
import { ResponseLogStatisticsDTOSchema } from './response-log-statistics.schema.ts';

export const LogStatisticsDTOSchema = z.object({
    requests: RequestLogStatisticsDTOSchema,
    responses: ResponseLogStatisticsDTOSchema,
});

export type LogStatisticsDTOData = z.output<typeof LogStatisticsDTOSchema>;
