import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { UploadSessionFileChunkPartSignSchema } from '../../../../domain/schemas/upload-session/file-chunk.schema.ts';

export const UploadSessionPartPathParametersSchema = z
    .object({
        uploadId: IdSchema,
        partIdentifier: z
            .union([
                IdSchema,
                z
                    .string()
                    .regex(/^\d+$/)
                    .transform(Number)
                    .pipe(UploadSessionFileChunkPartSignSchema),
            ])
            .meta({ description: 'The part UUID or its positive integer part sign.' }),
    })
    .meta({ id: 'UploadSessionPartPathParametersSchema' });
