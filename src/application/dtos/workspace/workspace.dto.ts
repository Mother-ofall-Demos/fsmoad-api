import type { z } from 'zod';

import type { Workspace } from '../../../domain/entities/workspace/workspace.entity.ts';
import { WorkspaceDTOSchema } from '../../../domain/schemas/workspace/workspace.schema.ts';

export type WorkspaceDTO = z.output<typeof WorkspaceDTOSchema>;

export function toWorkspaceDTO(workspace: Workspace): WorkspaceDTO {
    return WorkspaceDTOSchema.parse({
        id: workspace.id.value,
        title: workspace.title.value,
        description: workspace.description.value,
        name: workspace.name.value,
        slug: workspace.slug.value,
        createdAt: workspace.createdAt.toISOString(),
        updatedAt: workspace.updatedAt.toISOString(),
    });
}
