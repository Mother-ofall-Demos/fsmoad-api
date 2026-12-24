import * as z from 'zod';

import { FILE_CONTENT_DISPOSITION_DEFAULT_VALUE } from '../../../../domain/constants/storage-engine/file-content.constants.ts';
import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export const FileContentQueryParametersSchema = z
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
        id: 'FileContentQueryParametersSchema',
        description: 'Query parameters for file content and headers',
    });

export const FileContentPathParametersSchema = z
    .object({
        fileId: IdSchema,
    })
    .meta({
        id: 'GetFileContentPathParametersSchema',
        description: 'Path parameters for file content and headers',
    });
