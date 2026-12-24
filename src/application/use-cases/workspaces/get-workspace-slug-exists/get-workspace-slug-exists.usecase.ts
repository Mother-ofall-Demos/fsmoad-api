import type { GetWorkspaceSlugExistsCommand } from './get-workspace-slug-exists.command.ts';
import type { GetWorkspaceSlugExistsResult } from './get-workspace-slug-exists.result.ts';

export interface GetWorkspaceSlugExistsUseCase {
    execute(command: GetWorkspaceSlugExistsCommand): Promise<GetWorkspaceSlugExistsResult>;
}
