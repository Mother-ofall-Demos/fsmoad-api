import type { AdminActionDeleteTokenByIdForApplicationByIdCommand } from './admin-action-delete-token-by-id-for-application-by-id.command.ts';
import type { AdminActionDeleteTokenByIdForApplicationByIdResult } from './admin-action-delete-token-by-id-for-application-by-id.result.ts';

export interface AdminActionDeleteTokenByIdForApplicationByIdUseCase {
    execute(
        command: AdminActionDeleteTokenByIdForApplicationByIdCommand
    ): Promise<AdminActionDeleteTokenByIdForApplicationByIdResult>;
}
