import type { GetWorkspaceNameExistsCommand } from './get-workspace-name-exists.command.ts';
import type { GetWorkspaceNameExistsResult } from './get-workspace-name-exists.result.ts';

export interface GetWorkspaceNameExistsUseCase {
    execute(command: GetWorkspaceNameExistsCommand): Promise<GetWorkspaceNameExistsResult>;
}
