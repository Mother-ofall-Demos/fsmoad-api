import type { CreateWorkspaceCommand } from './create-workspace.command.ts';
import type { CreateWorkspaceResult } from './create-workspace.result.ts';

export interface CreateWorkspaceUseCase {
    execute(command: CreateWorkspaceCommand): Promise<CreateWorkspaceResult>;
}
