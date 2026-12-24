import type { AdminActionDeleteApplicationByIdCommand } from './admin-action-delete-application-by-id.command.ts';
import type { AdminActionDeleteApplicationByIdResult } from './admin-action-delete-application-by-id.result.ts';

export interface AdminActionDeleteApplicationByIdUseCase {
    execute(
        command: AdminActionDeleteApplicationByIdCommand
    ): Promise<AdminActionDeleteApplicationByIdResult>;
}
