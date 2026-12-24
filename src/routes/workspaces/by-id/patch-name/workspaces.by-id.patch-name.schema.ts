import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { NameSchema } from '../../../../domain/schemas/name.schema.ts';
import { WorkspaceDTOSchema } from '../../../../domain/schemas/workspace/workspace.schema.ts';

export const UpdateWorkspaceNamePathParametersSchema = z
    .object({ workspaceId: IdSchema })
    .meta({ id: 'UpdateWorkspaceNamePathParametersSchema' });
export const UpdateWorkspaceNameRequestBodySchema = z
    .object({ name: NameSchema })
    .meta({ id: 'UpdateWorkspaceNameRequestBodySchema' });
export const UpdateWorkspaceNameRequestQuerySchema = z
    .object({
        autoConfigure: z
            .preprocess((value) => {
                if (value === 'true') return true;
                if (value === 'false') return false;
                return value;
            }, z.boolean().default(false))
            .meta({ description: 'When true, retry a duplicate name with a four-digit suffix.' }),
    })
    .meta({ id: 'UpdateWorkspaceNameRequestQuerySchema' });
export const UpdateWorkspaceNameResponseSchema = WorkspaceDTOSchema.meta({
    id: 'UpdateWorkspaceNameResponseSchema',
    description: 'The updated workspace',
});
