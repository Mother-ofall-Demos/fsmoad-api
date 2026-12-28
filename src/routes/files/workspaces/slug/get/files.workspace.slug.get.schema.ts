import * as z from 'zod';

import { FILE_CONTENT_DISPOSITION_DEFAULT_VALUE } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import {
    FileExtensionSchema,
    FileNameSchema,
} from '../../../../../domain/schemas/file/file.schema.ts';
import { SlugSchema } from '../../../../../domain/schemas/slug.schema.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export const GetFileContentByWorkspaceSlugParametersSchema = z
    .object({
        // OpenAPI generation tracks parameters by schema instance.
        workspaceSlug: SlugSchema.clone(),
        fileName: FileNameSchema,
        extension: FileExtensionSchema.clone(),
    })
    .meta({
        id: 'GetFileContentByWorkspaceSlugParametersSchema',
        description: 'Parameters for getting file content by workspace slug and filename',
    });

export const GetFileContentByWorkspaceSlugQueryParametersSchema = z
    .object({
        disposition: z
            .enum(FILE_CONTENT_DISPOSITION)
            .default(FILE_CONTENT_DISPOSITION_DEFAULT_VALUE),
        offset: z.coerce.bigint().optional().meta({
            description:
                'Start an open-ended read of up to 5 MiB when no Range header is supplied.',
        }),
    })
    .meta({
        id: 'GetFileContentByWorkspaceSlugQueryParametersSchema',
        description: 'Query parameters for getting file content by workspace slug and filename',
    });
