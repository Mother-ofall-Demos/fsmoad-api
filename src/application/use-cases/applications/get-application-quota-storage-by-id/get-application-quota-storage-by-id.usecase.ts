import type { GetApplicationQuotaStorageByIdCommand } from './get-application-quota-storage-by-id.command.ts';
import type { GetApplicationQuotaStorageByIdResult } from './get-application-quota-storage-by-id.result.ts';

export interface GetApplicationQuotaStorageByIdUseCase {
    execute(
        command: GetApplicationQuotaStorageByIdCommand
    ): Promise<GetApplicationQuotaStorageByIdResult>;
}
