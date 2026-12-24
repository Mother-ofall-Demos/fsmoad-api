import type { GetApplicationUsedStorageByIdCommand } from './get-application-used-storage-by-id.command.ts';
import type { GetApplicationUsedStorageByIdResult } from './get-application-used-storage-by-id.result.ts';

export interface GetApplicationUsedStorageByIdUseCase {
    execute(
        command: GetApplicationUsedStorageByIdCommand
    ): Promise<GetApplicationUsedStorageByIdResult>;
}
