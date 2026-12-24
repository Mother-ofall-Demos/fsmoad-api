import * as z from 'zod';

import { FileDTOSchema } from '../../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../../domain/schemas/id.schema.ts';

export const GetFileByIdPathParametersSchema = z.object({ fileId: IdSchema }).meta({
    id: 'GetFileByIdPathParametersSchema',
    description: 'Path parameters for getting a file by ID',
});

export const GetFileByIdResponseSchema = FileDTOSchema.meta({
    id: 'GetFileByIdResponseSchema',
    description: 'File metadata for the authenticated application',
});
