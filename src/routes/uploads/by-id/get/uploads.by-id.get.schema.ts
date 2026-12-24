import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { UploadSessionDTOSchema } from '../../../../domain/schemas/upload-session/upload-session.schema.ts';

export const GetUploadSessionMetadataPathParametersSchema = z
    .object({
        uploadId: IdSchema,
    })
    .meta({
        id: 'GetUploadSessionMetadataPathParamsSchema',
        description: 'Schema for the path parameters of the GetUploadSessionMetadata endpoint',
    });

export const GetUploadSessionMetadataResponseSchema = UploadSessionDTOSchema.meta({
    id: 'GetUploadSessionMetadataResponseSchema',
    description: 'Schema for the response of the GetUploadSessionMetadata endpoint',
});
