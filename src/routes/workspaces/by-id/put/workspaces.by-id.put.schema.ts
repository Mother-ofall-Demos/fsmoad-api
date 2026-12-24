import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { NameSchema } from '../../../../domain/schemas/name.schema.ts';
import { SlugSchema } from '../../../../domain/schemas/slug.schema.ts';
import {
    WorkspaceDescriptionSchema,
    WorkspaceDTOSchema,
    WorkspaceTitleSchema,
} from '../../../../domain/schemas/workspace/workspace.schema.ts';

export const UpdateWorkspaceByIdPathParametersSchema = z.object({ workspaceId: IdSchema }).meta({
    id: 'UpdateWorkspaceByIdPathParametersSchema',
    description: 'Path parameters for replacing a workspace',
});
export const UpdateWorkspaceByIdRequestBodySchema = z
    .object({
        title: WorkspaceTitleSchema,
        description: WorkspaceDescriptionSchema,
        name: NameSchema,
        slug: SlugSchema,
    })
    .meta({
        id: 'UpdateWorkspaceByIdRequestBodySchema',
        description: 'Complete workspace details',
    });
export const UpdateWorkspaceByIdResponseSchema = WorkspaceDTOSchema.meta({
    id: 'UpdateWorkspaceByIdResponseSchema',
    description: 'The updated workspace',
});
