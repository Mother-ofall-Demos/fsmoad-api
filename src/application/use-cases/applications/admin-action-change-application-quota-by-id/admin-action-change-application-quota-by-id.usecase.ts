import type { AdminActionChangeApplicationQuotaByIdCommand } from './admin-action-change-application-quota-by-id.command.ts';
import type { AdminActionChangeApplicationQuotaByIdResult } from './admin-action-change-application-quota-by-id.result.ts';

export interface AdminActionChangeApplicationQuotaByIdUseCase {
    execute(
        command: AdminActionChangeApplicationQuotaByIdCommand
    ): Promise<AdminActionChangeApplicationQuotaByIdResult>;
}
