import * as z from 'zod';

import {
    FileDTOSchema,
    FileMetadataSchema,
    FileNameForWriteSchema,
    FileNamespaceForWriteSchema,
} from '../../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../../domain/schemas/id.schema.ts';

export const UpdateFileByIdPathParametersSchema = z.object({ fileId: IdSchema }).meta({
    id: 'UpdateFileByIdPathParameters',
    description: 'Path parameters for updating file details',
});

export const UpdateFileByIdRequestBodySchema = z
    .strictObject({
        name: FileNameForWriteSchema,
        namespace: FileNamespaceForWriteSchema,
        metadata: FileMetadataSchema,
    })
    .partial()
    .refine((body) => Object.keys(body).length > 0, 'At least one file field is required')
    .meta({
        id: 'UpdateFileByIdRequestBody',
        description:
            'Provide at least one field. A supplied metadata object replaces the stored metadata.',
    });

export const UpdateFileByIdResponseSchema = FileDTOSchema.meta({
    id: 'UpdateFileByIdResponse',
    description: 'The updated file details',
});
