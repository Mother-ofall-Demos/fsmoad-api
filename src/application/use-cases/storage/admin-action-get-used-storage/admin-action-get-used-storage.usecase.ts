import type { AdminActionGetUsedStorageCommand } from './admin-action-get-used-storage.command.ts';
import type { AdminActionGetUsedStorageResult } from './admin-action-get-used-storage.result.ts';

export interface AdminActionGetUsedStorageUseCase {
    execute(command: AdminActionGetUsedStorageCommand): Promise<AdminActionGetUsedStorageResult>;
}
