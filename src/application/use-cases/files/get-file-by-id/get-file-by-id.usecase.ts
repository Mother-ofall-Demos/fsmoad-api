import type { GetFileByIdCommand } from './get-file-by-id.command.ts';
import type { GetFileByIdResult } from './get-file-by-id.result.ts';

export interface GetFileByIdUseCase {
    execute(command: GetFileByIdCommand): Promise<GetFileByIdResult>;
}
