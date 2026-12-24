import * as z from 'zod';

import { ParsedUploadSchema } from '../../domain/schemas/storage-engine/simple-file-upload.schema.ts';
import { UploadSessionFileChunkDTOSchema } from '../../domain/schemas/upload-session/file-chunk.schema.ts';
import { apiErrorSchema } from '../../schemas/error.schema.ts';

export const UploadSessionPartQuerySchema = z.object({
    retryFailureAttempt: z
        .enum(['true', 'false'])
        .default('false')
        .transform((value) => value === 'true')
        .meta({
            description:
                'Allow retrying a failed part and replacing conflicting staging for incomplete parts. Completed parts accept identical bytes only.',
        }),
});

export const UploadSessionPartBinaryBodySchema = ParsedUploadSchema.extend({
    buffer: ParsedUploadSchema.shape.buffer.meta({
        override: { type: 'string', format: 'binary' },
    }),
}).meta({
    override: ({ jsonSchema }) => {
        delete jsonSchema.properties;
        delete jsonSchema.required;
        delete jsonSchema.additionalProperties;
        jsonSchema.type = 'string';
        jsonSchema.format = 'binary';
    },
});

export const UploadSessionPartResponseSchema = UploadSessionFileChunkDTOSchema.meta({
    id: 'UploadSessionPartResponseSchema',
    description: 'The uploaded part metadata, committed byte count, and completion time.',
});

export const UploadSessionPartResponses = {
    200: UploadSessionPartResponseSchema,
    400: apiErrorSchema,
    401: apiErrorSchema,
    403: apiErrorSchema,
    404: apiErrorSchema,
    409: apiErrorSchema,
    413: apiErrorSchema,
    415: apiErrorSchema,
    500: apiErrorSchema,
};

export const UploadSessionPartFailureMap = {
    upload_session_not_found: {
        body: { error: true, message: 'Upload session not found' },
        statusCode: 404,
    },
    upload_session_part_not_found: {
        body: { error: true, message: 'Upload part not found' },
        statusCode: 404,
    },
    upload_session_cannot_accept_part: {
        body: { error: true, message: 'Upload session cannot accept this part' },
        statusCode: 409,
    },
    upload_session_chunk_failed_retry_required: {
        body: {
            error: true,
            message: 'Upload part failed; retryFailureAttempt=true is required',
        },
        statusCode: 409,
    },
    invalid_upload_session_part: {
        body: { error: true, message: 'Invalid upload part' },
        statusCode: 400,
    },
    upload_session_part_content_conflict: {
        body: {
            error: true,
            message: 'Upload part content conflicts with staged content',
        },
        statusCode: 409,
    },
} as const;
