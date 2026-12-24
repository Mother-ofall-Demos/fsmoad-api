import type { AdminActionGetReservedStorageCommand } from './admin-action-get-reserved-storage.command.ts';
import type { AdminActionGetReservedStorageResult } from './admin-action-get-reserved-storage.result.ts';

export interface AdminActionGetReservedStorageUseCase {
    execute(
        command: AdminActionGetReservedStorageCommand
    ): Promise<AdminActionGetReservedStorageResult>;
}
