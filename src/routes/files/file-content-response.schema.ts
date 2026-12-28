import * as z from 'zod';

import { apiErrorSchema } from '../../schemas/error.schema.ts';
import { FileContentResponseHeadersSchema } from './file-content-response-headers.schema.ts';

export const FileContentResponseSchema = {
    description: 'The complete content.',
    headers: FileContentResponseHeadersSchema,
    content: {
        '*/*': {
            schema: z.instanceof(Buffer).meta({
                id: 'FileContentResponseSchema',
                override: { type: 'string', format: 'binary' },
            }),
        },
    },
};

export const FileDownloadResponseSchema = {
    ...FileContentResponseSchema,
    headers: {
        ...FileContentResponseHeadersSchema,
        'Accept-Ranges': { type: 'string', example: 'bytes' },
    },
};

export const PartialFileDownloadResponseSchema = {
    ...FileDownloadResponseSchema,
    description:
        'A single inclusive range of up to 5 MiB with application/octet-stream media type.',
    headers: {
        ...FileDownloadResponseSchema.headers,
        'Content-Range': { type: 'string', example: 'bytes 0-1023/2048' },
    },
};

export const FileRangeErrorResponseSchema = {
    description:
        'The range is invalid, unsatisfiable, exceeds 5 MiB or is required for a larger file.',
    headers: {
        'Accept-Ranges': { type: 'string', example: 'bytes' },
        'Content-Range': { type: 'string', example: 'bytes */2048' },
    },
    content: { 'application/json': { schema: apiErrorSchema } },
};
