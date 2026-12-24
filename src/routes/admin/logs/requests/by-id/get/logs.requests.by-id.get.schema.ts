import * as z from 'zod';

import { RequestLogDTOSchema } from '../../../../../../domain/schemas/auditing/request.schema.ts';
import { IdSchema } from '../../../../../../domain/schemas/id.schema.ts';

export const GetRequestLogByIdPathParametersSchema = z
    .object({
        requestLogId: IdSchema,
    })
    .meta({
        id: 'GetRequestLogByIdPathParametersSchema',
        description: 'Path parameters for getting a request log by ID',
    });

export const GetRequestLogByIdResponseSchema = RequestLogDTOSchema.meta({
    id: 'GetRequestLogByIdResponseSchema',
    description: 'Response schema for getting a request log by ID',
});
