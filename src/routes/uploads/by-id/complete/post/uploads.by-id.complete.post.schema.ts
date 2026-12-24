import * as z from 'zod';

import { FileDTOSchema } from '../../../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const CompleteUploadSessionPathParametersSchema = z.object({ uploadId: IdSchema }).meta({
    id: 'CompleteUploadSessionPathParametersSchema',
});

export const CompleteUploadSessionResponseSchema = FileDTOSchema.meta({
    id: 'CompleteUploadSessionResponseSchema',
    description: 'The file created from the completed upload',
});
