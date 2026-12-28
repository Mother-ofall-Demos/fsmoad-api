import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { MAX_PAGE_LIMIT } from '../../../../domain/schemas/pagination.schema.ts';
import { UploadSessionDTOSchema } from '../../../../domain/schemas/upload-session/upload-session.schema.ts';

export const GetUploadSessionMetadataPathParametersSchema = z
    .object({
        uploadId: IdSchema,
    })
    .meta({
        id: 'GetUploadSessionMetadataPathParamsSchema',
        description: 'Schema for the path parameters of the GetUploadSessionMetadata endpoint',
    });

export const GetUploadSessionMetadataQuerySchema = z.object({
    page: z.coerce
        .number()
        .int()
        .min(1)
        .max(Math.floor(Number.MAX_SAFE_INTEGER / MAX_PAGE_LIMIT))
        .default(1)
        .meta({ description: 'Page of 100 parts, ordered by part number' }),
});

export const GetUploadSessionMetadataResponseSchema = UploadSessionDTOSchema.meta({
    id: 'GetUploadSessionMetadataResponseSchema',
    description:
        'Upload metadata and the requested page of parts. partsPagination is present for multiple pages or page numbers above one.',
});
