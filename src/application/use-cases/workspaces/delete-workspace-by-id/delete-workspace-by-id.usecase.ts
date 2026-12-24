import type { DeleteWorkspaceByIdCommand } from './delete-workspace-by-id.command.ts';
import type { DeleteWorkspaceByIdResult } from './delete-workspace-by-id.result.ts';

export interface DeleteWorkspaceByIdUseCase {
    execute(command: DeleteWorkspaceByIdCommand): Promise<DeleteWorkspaceByIdResult>;
}
