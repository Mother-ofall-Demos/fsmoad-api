import * as z from 'zod';

import { createOrderQuerySchema } from '../../../api/schemas/order.schema.ts';
import { createPaginationQuerySchema } from '../../../api/schemas/pagination.schema.ts';
import { DEFAULT_UPLOAD_SESSION_STATUS } from '../../../domain/constants/upload-session.constants.ts';
import {
    FileExtensionSchema,
    FileMimeTypeSchema,
    FileNamespaceSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { createPaginatedResponseSchema } from '../../../domain/schemas/pagination.schema.ts';
import {
    UploadSessionDTOSchema,
    UploadSessionStatusSchema,
} from '../../../domain/schemas/upload-session/upload-session.schema.ts';

const uploadOrderFieldsSchema = UploadSessionDTOSchema.omit({
    workspace: true,
    lastChunkUploaded: true,
    fileChunks: true,
});

export const GetAllApplicationUploadSessionsQueryParametersSchema = createPaginationQuerySchema({
    order: createOrderQuerySchema(uploadOrderFieldsSchema).optional(),
    q: z.string().optional(),
    workspaceId: IdSchema.optional(),
    namespace: FileNamespaceSchema.optional(),
    mimeType: FileMimeTypeSchema.optional(),
    extension: FileExtensionSchema.optional(),
    status: UploadSessionStatusSchema.default(DEFAULT_UPLOAD_SESSION_STATUS),
}).meta({
    id: 'GetAllApplicationUploadSessionsQueryParameters',
    description: 'Query parameters for retrieving all application upload sessions',
});

export const GetAllApplicationUploadSessionsResponseSchema = createPaginatedResponseSchema(
    UploadSessionDTOSchema
).meta({
    id: 'GetAllApplicationUploadSessionsResponse',
    description: 'Paginated response for retrieving all application upload sessions',
});
