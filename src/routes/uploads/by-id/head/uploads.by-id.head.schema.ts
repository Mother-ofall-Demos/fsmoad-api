import * as z from 'zod';

import { UPLOAD_COMMITTED_OFFSET_HEADERS } from '../../../../domain/constants/upload-session.constants.ts';
import { IdSchema } from '../../../../domain/schemas/id.schema.ts';

export const HeadUploadCommittedOffsetPathParametersSchema = z
    .object({
        uploadId: IdSchema,
    })
    .meta({
        id: 'HeadUploadCommittedOffsetPathParamsSchema',
        description: 'Schema for the path parameters of the HeadUploadCommittedOffset endpoint',
    });

// Fastify Swagger wraps each JSON Schema here in an OpenAPI Header Object.
export const UploadCommittedOffsetResponseHeadersSchema = {
    [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_COMMITTED_OFFSET]: {
        type: 'string',
        pattern: String.raw`^\d+$`,
        description: 'Number of bytes committed to the upload session so far',
    },
    [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_LENGTH]: {
        type: 'string',
        pattern: String.raw`^\d+$`,
        description: 'Total size of the upload in bytes',
    },
    'Cache-Control': {
        type: 'string',
        description: 'Always no-store, because the committed offset changes as parts are uploaded',
    },
};

export const HeadUploadCommittedOffsetResponseSchema = {
    description: 'The committed offset and total length of the upload, without a response body.',
    headers: UploadCommittedOffsetResponseHeadersSchema,
};
