import * as z from 'zod';

import { createOrderQuerySchema } from '../../../api/schemas/order.schema.ts';
import { createPaginationQuerySchema } from '../../../api/schemas/pagination.schema.ts';
import { DEFAULT_FILE_STATUS_FILTER } from '../../../domain/constants/file.constants.ts';
import {
    FileDTOSchema,
    FileExtensionSchema,
    FileMimeTypeSchema,
    FileNamespaceSchema,
    FileSchema,
    FileStatusSchema,
} from '../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { createPaginatedResponseSchema } from '../../../domain/schemas/pagination.schema.ts';

const fileOrderFieldsSchema = FileDTOSchema.omit({ workspace: true, contentPaths: true }).extend(
    FileSchema.pick({ applicationId: true, workspaceId: true, objectId: true, checksum: true })
        .shape
);

export const GetAllApplicationFilesQueryParametersSchema = createPaginationQuerySchema({
    order: createOrderQuerySchema(fileOrderFieldsSchema).optional(),
    q: z.string().optional(),
    workspaceId: IdSchema.optional(),
    namespace: FileNamespaceSchema.optional(),
    mimeType: FileMimeTypeSchema.optional(),
    extension: FileExtensionSchema.optional(),
    status: FileStatusSchema.default(DEFAULT_FILE_STATUS_FILTER),
}).meta({
    id: 'GetAllApplicationFilesQueryParameters',
    description: 'Query parameters for retrieving all application files',
});

export const GetAllApplicationFilesResponseSchema = createPaginatedResponseSchema(
    FileDTOSchema
).meta({
    id: 'GetAllApplicationFilesResponse',
    description: 'Paginated response for retrieving all application files',
});
