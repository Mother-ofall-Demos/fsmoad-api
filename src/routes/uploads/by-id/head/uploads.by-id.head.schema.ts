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
        description:
            'End of the contiguous completed prefix. Use this offset for PATCH unless it equals Upload-Length.',
    },
    [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_COMMITTED_BYTES]: {
        type: 'string',
        pattern: String.raw`^\d+$`,
        description:
            'Total committed bytes across all parts, including parts received out of order.',
    },
    [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_LENGTH]: {
        type: 'string',
        pattern: String.raw`^\d+$`,
        description: 'Total size of the upload in bytes',
    },
    'Cache-Control': {
        type: 'string',
        description: 'Always no-store, because upload progress changes as parts are uploaded',
    },
};

export const HeadUploadCommittedOffsetResponseSchema = {
    description:
        'The resume offset, total committed bytes and upload length, without a response body.',
    headers: UploadCommittedOffsetResponseHeadersSchema,
};
