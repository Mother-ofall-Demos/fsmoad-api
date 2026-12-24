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
                'The exact initial byte of the part to upload, as a nonnegative decimal integer. Zero selects the first part.',
        }),
    })
    .meta({ id: 'PatchUploadSessionHeadersSchema' });
