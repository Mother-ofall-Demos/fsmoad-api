import * as z from 'zod';

import { ResponseLogDTOSchema } from '../../../../../../domain/schemas/auditing/response.schema.ts';
import { IdSchema } from '../../../../../../domain/schemas/id.schema.ts';

export const GetResponseLogByIdPathParametersSchema = z
    .object({
        responseLogId: IdSchema,
    })
    .meta({
        id: 'GetResponseLogByIdPathParametersSchema',
        description: 'Path parameters for getting a response log by ID',
    });

export const GetResponseLogByIdResponseSchema = ResponseLogDTOSchema.meta({
    id: 'GetResponseLogByIdResponseSchema',
    description: 'Response schema for getting a response log by ID',
});
