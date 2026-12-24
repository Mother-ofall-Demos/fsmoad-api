import type { AdminActionGetQuotaStorageCommand } from './admin-action-get-quota-storage.command.ts';
import type { AdminActionGetQuotaStorageResult } from './admin-action-get-quota-storage.result.ts';

export interface AdminActionGetQuotaStorageUseCase {
    execute(command: AdminActionGetQuotaStorageCommand): Promise<AdminActionGetQuotaStorageResult>;
}
