import type { UpdateFileByIdCommand } from './update-file-by-id.command.ts';
import type { UpdateFileByIdResult } from './update-file-by-id.result.ts';

export interface UpdateFileByIdUseCase {
    execute(command: UpdateFileByIdCommand): Promise<UpdateFileByIdResult>;
}
