import * as z from 'zod';

import { FILE_CONTENT_DISPOSITION_DEFAULT_VALUE } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import {
    FileExtensionSchema,
    FileNameSchema,
    FileNamespaceSchema,
} from '../../../../../domain/schemas/file/file.schema.ts';
import { SlugSchema } from '../../../../../domain/schemas/slug.schema.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export const GetFileContentByWorkspacePathParametersSchema = z
    .object({
        workspaceSlug: SlugSchema,
        namespace: FileNamespaceSchema,
        fileName: FileNameSchema.clone(),
        extension: FileExtensionSchema.clone(),
    })
    .meta({
        id: 'GetFileContentByWorkspacePathParametersSchema',
        description: 'Parameters for getting file content by workspace path',
    });

export const GetFileContentByWorkspacePathQueryParametersSchema = z
    .object({
        disposition: z
            .enum(FILE_CONTENT_DISPOSITION)
            .default(FILE_CONTENT_DISPOSITION_DEFAULT_VALUE),
        offset: z.coerce.bigint().optional().meta({
            description:
                'The starting byte offset for the file content range. Only applicable for files that their size exceeds the maximum read range size.',
        }),
    })
    .meta({
        id: 'GetFileContentByWorkspacePathQueryParametersSchema',
        description: 'Query parameters for getting file content by workspace path',
    });
