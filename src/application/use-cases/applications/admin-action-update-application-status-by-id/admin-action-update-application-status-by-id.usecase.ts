import type { AdminActionUpdateApplicationStatusByIdCommand } from './admin-action-update-application-status-by-id.command.ts';
import type { AdminActionUpdateApplicationStatusByIdResult } from './admin-action-update-application-status-by-id.result.ts';

export interface AdminActionUpdateApplicationStatusByIdUseCase {
    execute(
        command: AdminActionUpdateApplicationStatusByIdCommand
    ): Promise<AdminActionUpdateApplicationStatusByIdResult>;
}
