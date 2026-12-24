import type { UpdateWorkspaceByIdCommand } from './update-workspace-by-id.command.ts';
import type { UpdateWorkspaceByIdResult } from './update-workspace-by-id.result.ts';

export interface UpdateWorkspaceByIdUseCase {
    execute(command: UpdateWorkspaceByIdCommand): Promise<UpdateWorkspaceByIdResult>;
}
