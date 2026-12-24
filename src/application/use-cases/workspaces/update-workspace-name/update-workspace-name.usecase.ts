import type { UpdateWorkspaceNameCommand } from './update-workspace-name.command.ts';
import type { UpdateWorkspaceNameResult } from './update-workspace-name.result.ts';

export interface UpdateWorkspaceNameUseCase {
    execute(command: UpdateWorkspaceNameCommand): Promise<UpdateWorkspaceNameResult>;
}
