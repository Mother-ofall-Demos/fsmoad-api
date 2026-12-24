import type { GetFileContentByWorkspaceSlugCommand } from './get-file-content-by-workspace-slug.command.ts';
import type { GetFileContentByWorkspaceSlugResult } from './get-file-content-by-workspace-slug.result.ts';

export interface GetFileContentByWorkspaceSlugUseCase {
    execute(
        command: GetFileContentByWorkspaceSlugCommand
    ): Promise<GetFileContentByWorkspaceSlugResult>;
}
