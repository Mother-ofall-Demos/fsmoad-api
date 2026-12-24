import * as z from 'zod';

import { FileContentResponseHeadersSchema } from './file-content-response-headers.schema.ts';

export const FileContentResponseSchema = {
    description:
        'The stored file bytes, or the requested inclusive byte range with application/octet-stream media type.',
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
