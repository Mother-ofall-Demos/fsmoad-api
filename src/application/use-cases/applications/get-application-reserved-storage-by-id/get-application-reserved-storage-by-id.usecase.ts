import type { GetApplicationReservedStorageByIdCommand } from './get-application-reserved-storage-by-id.command.ts';
import type { GetApplicationReservedStorageByIdResult } from './get-application-reserved-storage-by-id.result.ts';

export interface GetApplicationReservedStorageByIdUseCase {
    execute(
        command: GetApplicationReservedStorageByIdCommand
    ): Promise<GetApplicationReservedStorageByIdResult>;
}
