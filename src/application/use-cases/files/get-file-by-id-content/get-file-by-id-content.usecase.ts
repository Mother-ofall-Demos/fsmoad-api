import type { GetFileByIdContentCommand } from './get-file-by-id-content.command.ts';
import type { GetFileByIdContentResult } from './get-file-by-id-content.result.ts';

export interface GetFileByIdContentUseCase {
    execute(command: GetFileByIdContentCommand): Promise<GetFileByIdContentResult>;
}
