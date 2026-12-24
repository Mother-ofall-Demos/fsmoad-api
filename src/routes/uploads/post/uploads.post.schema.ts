import * as z from 'zod';

import {
    FileMetadataSchema,
    FileMimeTypeSchema,
    FileNameSchema,
    FileNamespaceSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { NonnegativeIntegerStringSchema } from '../../../domain/schemas/nonnegative-integer.schema.ts';
import { UploadSessionDTOSchema } from '../../../domain/schemas/upload-session/upload-session.schema.ts';

export const CreateUploadSessionRequestBodySchema = z
    .object({
        workspaceId: IdSchema,
        name: FileNameSchema,
        namespace: FileNamespaceSchema,
        mimeType: FileMimeTypeSchema,
        totalSizeBytes: z
            .union([z.int().nonnegative(), NonnegativeIntegerStringSchema])
            .transform(BigInt)
            .meta({
                description:
                    'Total file size in bytes. Use a decimal string for exact large values.',
            }),
        metadata: FileMetadataSchema.default({}),
    })
    .meta({
        id: 'CreateUploadSessionRequestBodySchema',
        description: 'Details of the file to upload in chunks',
    });

export const CreateUploadSessionResponseSchema = UploadSessionDTOSchema.meta({
    id: 'CreateUploadSessionResponseSchema',
    description: 'The created upload session and its ordered file chunks',
});

export { FileNameConflictQuerySchema as CreateUploadSessionRequestQuerySchema } from '../../../api/schemas/file-name-conflict.schema.ts';
