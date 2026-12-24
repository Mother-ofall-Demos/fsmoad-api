import type { UpdateFileWorkspaceCommand } from './update-file-workspace.command.ts';
import type { UpdateFileWorkspaceResult } from './update-file-workspace.result.ts';

export interface UpdateFileWorkspaceUseCase {
    execute(command: UpdateFileWorkspaceCommand): Promise<UpdateFileWorkspaceResult>;
}
