import type { AdminActionCreateApplicationCommand } from './admin-action-create-application.command.ts';
import type { AdminActionCreateApplicationResult } from './admin-action-create-application.result.ts';

export interface AdminActionCreateApplicationUseCase {
    execute(
        command: AdminActionCreateApplicationCommand
    ): Promise<AdminActionCreateApplicationResult>;
}
