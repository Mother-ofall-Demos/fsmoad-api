import type { UpdateWorkspaceSlugCommand } from './update-workspace-slug.command.ts';
import type { UpdateWorkspaceSlugResult } from './update-workspace-slug.result.ts';

export interface UpdateWorkspaceSlugUseCase {
    execute(command: UpdateWorkspaceSlugCommand): Promise<UpdateWorkspaceSlugResult>;
}
