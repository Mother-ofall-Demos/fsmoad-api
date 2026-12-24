import type { GetAllWorkspacesCommand } from './get-all-workspaces.command.ts';
import type { GetAllWorkspacesResult } from './get-all-workspaces.result.ts';

export interface GetAllWorkspacesUseCase {
    execute(command: GetAllWorkspacesCommand): Promise<GetAllWorkspacesResult>;
}
