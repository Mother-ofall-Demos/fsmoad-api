import type { GetFileContentByWorkspacePathCommand } from './get-file-content-by-workspace-path.command.ts';
import type { GetFileContentByWorkspacePathResult } from './get-file-content-by-workspace-path.result.ts';

export interface GetFileContentByWorkspacePathUseCase {
    execute(
        command: GetFileContentByWorkspacePathCommand
    ): Promise<GetFileContentByWorkspacePathResult>;
}
