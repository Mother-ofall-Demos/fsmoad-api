import type { DeleteFileByIdCommand } from './delete-file-by-id.command.ts';
import type { DeleteFileByIdResult } from './delete-file-by-id.result.ts';

export interface DeleteFileByIdUseCase {
    execute(command: DeleteFileByIdCommand): Promise<DeleteFileByIdResult>;
}
