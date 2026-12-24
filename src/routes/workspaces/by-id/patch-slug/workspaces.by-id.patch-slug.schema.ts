import * as z from 'zod';

import { IdSchema } from '../../../../domain/schemas/id.schema.ts';
import { SlugSchema } from '../../../../domain/schemas/slug.schema.ts';
import { WorkspaceDTOSchema } from '../../../../domain/schemas/workspace/workspace.schema.ts';

export const UpdateWorkspaceSlugPathParametersSchema = z
    .object({ workspaceId: IdSchema })
    .meta({ id: 'UpdateWorkspaceSlugPathParametersSchema' });
export const UpdateWorkspaceSlugRequestBodySchema = z
    .object({ slug: SlugSchema })
    .meta({ id: 'UpdateWorkspaceSlugRequestBodySchema' });
export const UpdateWorkspaceSlugRequestQuerySchema = z
    .object({
        autoConfigure: z
            .preprocess((value) => {
                if (value === 'true') return true;
                if (value === 'false') return false;
                return value;
            }, z.boolean().default(false))
            .meta({ description: 'When true, retry a duplicate slug with a four-digit suffix.' }),
    })
    .meta({ id: 'UpdateWorkspaceSlugRequestQuerySchema' });
export const UpdateWorkspaceSlugResponseSchema = WorkspaceDTOSchema.meta({
    id: 'UpdateWorkspaceSlugResponseSchema',
    description: 'The updated workspace',
});
