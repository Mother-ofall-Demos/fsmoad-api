import * as z from 'zod';

import { FileDTOSchema } from '../../../../../domain/schemas/file/file.schema.ts';
import { IdSchema } from '../../../../../domain/schemas/id.schema.ts';

export const UpdateFileWorkspacePathParametersSchema = z
    .object({
        fileId: IdSchema,
    })
    .meta({
        id: 'UpdateFileWorkspacePathParameters',
        description: 'Path parameters for updating a file workspace',
    });

export const UpdateFileWorkspaceRequestBodySchema = z
    .object({
        currentWorkspace: IdSchema,
        newWorkspace: IdSchema,
    })
    .meta({
        id: 'UpdateFileWorkspaceRequestBody',
        description: 'Request body for updating a file workspace',
    });

export const UpdateFileWorkspaceResponseNothingToUpdateSchema = z
    .object({
        type: z.literal('nothing_to_update'),
        message: z.string(),
    })
    .meta({
        id: 'UpdateFileWorkspaceResponseNothingToUpdateSchema',
        description:
            'Schema for the response body when there is nothing to update for a file workspace',
    });

export const UpdateFileWorkspaceResponseSchema = FileDTOSchema.meta({
    id: 'UpdateFileWorkspaceResponse',
    description: 'Response schema for updating a file workspace',
});
