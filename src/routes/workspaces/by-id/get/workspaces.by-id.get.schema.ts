import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { WorkspaceDTOSchema } from '../../../../domain/schemas/workspace/workspace.schema.ts';

export const GetWorkspaceByIdPathParametersSchema = z.object({ workspaceId: IdSchema }).meta({
    id: 'GetWorkspaceByIdPathParametersSchema',
    description: 'Path parameters for getting a workspace by ID',
});

export const GetWorkspaceByIdResponseSchema = WorkspaceDTOSchema.meta({
    id: 'GetWorkspaceByIdResponseSchema',
    description: 'Workspace owned by the authenticated application',
});
