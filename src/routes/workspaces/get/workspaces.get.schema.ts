import { z } from 'zod';

import { WorkspaceDTOSchema } from '../../../domain/schemas/workspace/workspace.schema.ts';

export const GetAllWorkspacesResponseSchema = z.array(WorkspaceDTOSchema).meta({
    id: 'GetAllWorkspacesResponseSchema',
    description: 'All workspaces owned by the authenticated application',
});
