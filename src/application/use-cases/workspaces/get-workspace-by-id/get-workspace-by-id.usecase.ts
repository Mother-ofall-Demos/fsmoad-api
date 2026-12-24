import type { GetWorkspaceByIdCommand } from './get-workspace-by-id.command.ts';
import type { GetWorkspaceByIdResult } from './get-workspace-by-id.result.ts';

export interface GetWorkspaceByIdUseCase {
    execute(command: GetWorkspaceByIdCommand): Promise<GetWorkspaceByIdResult>;
}
