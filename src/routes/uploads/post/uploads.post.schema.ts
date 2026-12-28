import * as z from 'zod';

import { APPLICATION_MAX_BYTES } from '../../../domain/constants/application.constants.ts';
import {
    FileMetadataSchema,
    FileMimeTypeSchema,
    FileNameForWriteSchema,
    FileNamespaceForWriteSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { NonnegativeIntegerStringSchema } from '../../../domain/schemas/nonnegative-integer.schema.ts';
import { UploadSessionDTOSchema } from '../../../domain/schemas/upload-session/upload-session.schema.ts';

export const CreateUploadSessionRequestBodySchema = z
    .object({
        workspaceId: IdSchema,
        name: FileNameForWriteSchema,
        namespace: FileNamespaceForWriteSchema,
        mimeType: FileMimeTypeSchema,
        totalSizeBytes: z
            .union([z.int().nonnegative(), NonnegativeIntegerStringSchema])
            .transform((value) => {
                if (typeof value === 'number') return BigInt(value);
                // Avoid constructing an arbitrarily large bigint from a decimal request body.
                const digits = value.replace(/^0+/, '');
                return digits.length > APPLICATION_MAX_BYTES.toString().length
                    ? null
                    : BigInt(digits);
            })
            .meta({
                description:
                    'Total file size in bytes. Use a decimal string for exact large values. Admission depends on quota and available storage.',
            }),
        metadata: FileMetadataSchema.default({}),
    })
    .meta({
        id: 'CreateUploadSessionRequestBodySchema',
        description:
            'Each application may have up to 16 outstanding sessions, including empty uploads.',
    });

export const CreateUploadSessionResponseSchema = UploadSessionDTOSchema.meta({
    id: 'CreateUploadSessionResponseSchema',
    description:
        'The created session and its first 100 parts. Use GET /v1/uploads/{uploadId}?page=2 for the next page.',
});

export { FileNameConflictQuerySchema as CreateUploadSessionRequestQuerySchema } from '../../../api/schemas/file-name-conflict.schema.ts';
