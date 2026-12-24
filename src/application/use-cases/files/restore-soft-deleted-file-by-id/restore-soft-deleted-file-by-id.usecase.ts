import type { RestoreSoftDeletedFileByIdCommand } from './restore-soft-deleted-file-by-id.command.ts';
import type { RestoreSoftDeletedFileByIdResult } from './restore-soft-deleted-file-by-id.result.ts';

export interface RestoreSoftDeletedFileByIdUseCase {
    execute(command: RestoreSoftDeletedFileByIdCommand): Promise<RestoreSoftDeletedFileByIdResult>;
}
