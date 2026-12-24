import type { GetApplicationStorageByIdCommand } from './get-application-storage-by-id.command.ts';
import type { GetApplicationStorageByIdResult } from './get-application-storage-by-id.result.ts';

export interface GetApplicationStorageByIdUseCase {
    execute(command: GetApplicationStorageByIdCommand): Promise<GetApplicationStorageByIdResult>;
}
