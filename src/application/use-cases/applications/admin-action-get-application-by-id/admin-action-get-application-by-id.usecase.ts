import type { AdminActionGetApplicationByIdCommand } from './admin-action-get-application-by-id.command.ts';
import type { AdminActionGetApplicationByIdResult } from './admin-action-get-application-by-id.result.ts';

export interface AdminActionGetApplicationByIdUseCase {
    execute(
        command: AdminActionGetApplicationByIdCommand
    ): Promise<AdminActionGetApplicationByIdResult>;
}
