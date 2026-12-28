import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { NonnegativeIntegerStringSchema } from '../../../../domain/schemas/nonnegative-integer.schema.ts';

export const PatchUploadSessionPathParametersSchema = z
    .object({
        uploadId: IdSchema,
    })
    .meta({ id: 'PatchUploadSessionPathParametersSchema' });

export const PatchUploadSessionHeadersSchema = z
    .object({
        'upload-offset': NonnegativeIntegerStringSchema.transform(BigInt).meta({
            description:
                'The exact initial byte of the part to upload. HEAD returns the next missing part start, or Upload-Length when all parts are complete.',
        }),
    })
    .meta({ id: 'PatchUploadSessionHeadersSchema' });
