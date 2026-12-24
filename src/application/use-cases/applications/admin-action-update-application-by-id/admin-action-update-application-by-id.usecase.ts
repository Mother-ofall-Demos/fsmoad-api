import type { AdminActionUpdateApplicationByIdCommand } from './admin-action-update-application-by-id.command.ts';
import type { AdminActionUpdateApplicationByIdResult } from './admin-action-update-application-by-id.result.ts';

export interface AdminActionUpdateApplicationByIdUseCase {
    execute(
        command: AdminActionUpdateApplicationByIdCommand
    ): Promise<AdminActionUpdateApplicationByIdResult>;
}
