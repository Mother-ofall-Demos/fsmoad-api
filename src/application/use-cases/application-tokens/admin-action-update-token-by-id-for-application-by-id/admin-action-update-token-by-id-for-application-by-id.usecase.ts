import type { AdminActionUpdateTokenByIdForApplicationByIdCommand } from './admin-action-update-token-by-id-for-application-by-id.command.ts';
import type { AdminActionUpdateTokenByIdForApplicationByIdResult } from './admin-action-update-token-by-id-for-application-by-id.result.ts';

export interface AdminActionUpdateTokenByIdForApplicationByIdUseCase {
    execute(
        command: AdminActionUpdateTokenByIdForApplicationByIdCommand
    ): Promise<AdminActionUpdateTokenByIdForApplicationByIdResult>;
}
