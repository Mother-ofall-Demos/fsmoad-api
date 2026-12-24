import type { AdminActionGetTotalStorageCommand } from './admin-action-get-total-storage.command.ts';
import type { AdminActionGetTotalStorageResult } from './admin-action-get-total-storage.result.ts';

export interface AdminActionGetTotalStorageUseCase {
    execute(command: AdminActionGetTotalStorageCommand): Promise<AdminActionGetTotalStorageResult>;
}
