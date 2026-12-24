import * as z from 'zod';

import { FileDTOSchema } from '../../../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const RestoreSoftDeletedFileByIdPathParametersSchema = z
    .object({
        fileId: IdSchema,
    })
    .meta({
        id: 'RestoreSoftDeletedFileByIdSchema',
        description: 'Schema for restoring a soft-deleted file by its ID',
    });

export const RestoreSoftDeleteFileByIdNothingToRestoreResponseBodySchema = z
    .object({
        type: z.literal('nothing_to_restore'),
        message: z.string(),
    })
    .meta({
        id: 'RestoreSoftDeleteFileByIdNothingToRestoreResponseBodySchema',
        description:
            'Schema for the response body when there is nothing to restore for a soft-deleted file by its ID',
    });

export const RestoreSoftDeletedFileByIdResponseBodySchema = FileDTOSchema.meta({
    id: 'RestoreSoftDeletedFileByIdResponseBodySchema',
    description: 'Schema for the response body when restoring a soft-deleted file by its ID',
});
