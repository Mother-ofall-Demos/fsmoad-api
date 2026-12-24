import type { AdminActionRevokeTokenByIdForApplicationByIdCommand } from './admin-action-revoke-token-by-id-for-application-by-id.command.ts';
import type { AdminActionRevokeTokenByIdForApplicationByIdResult } from './admin-action-revoke-token-by-id-for-application-by-id.result.ts';

export interface AdminActionRevokeTokenByIdForApplicationByIdUseCase {
    execute(
        command: AdminActionRevokeTokenByIdForApplicationByIdCommand
    ): Promise<AdminActionRevokeTokenByIdForApplicationByIdResult>;
}
