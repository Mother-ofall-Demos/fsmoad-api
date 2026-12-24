import * as z from 'zod';

import { NameSchema } from '../../../domain/schemas/name.schema.ts';
import { SlugSchema } from '../../../domain/schemas/slug.schema.ts';
import {
    WorkspaceDescriptionSchema,
    WorkspaceDTOSchema,
    WorkspaceTitleSchema,
} from '../../../domain/schemas/workspace/workspace.schema.ts';

export const CreateWorkspaceRequestBodySchema = z
    .object({
        title: WorkspaceTitleSchema,
        description: WorkspaceDescriptionSchema,
        name: NameSchema.nullable().default(null),
        slug: SlugSchema.nullable().default(null),
    })
    .meta({
        id: 'CreateWorkspaceRequestBodySchema',
        description: 'Workspace details',
    });

export const CreateWorkspaceRequestQuerySchema = z
    .object({
        autoGenerateName: z
            .enum(['true', 'false'])
            .default('false')
            .transform((value) => value === 'true')
            .meta({
                description:
                    'When true, add a numeric suffix to a duplicate name; otherwise return a conflict.',
            }),
        autoGenerateSlug: z
            .enum(['true', 'false'])
            .default('false')
            .transform((value) => value === 'true')
            .meta({
                description:
                    'When true, add a numeric suffix to a duplicate slug; otherwise return a conflict.',
            }),
    })
    .meta({ id: 'CreateWorkspaceRequestQuerySchema', description: 'Optional conflict settings' });

export const CreateWorkspaceResponseSchema = WorkspaceDTOSchema.meta({
    id: 'CreateWorkspaceResponseSchema',
    description: 'The created workspace',
});
