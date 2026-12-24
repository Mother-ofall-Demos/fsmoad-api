import type { AdminActionGetTokenByIdForApplicationByIdCommand } from './admin-action-get-token-by-id-for-application-by-id.command.ts';
import type { AdminActionGetTokenByIdForApplicationByIdResult } from './admin-action-get-token-by-id-for-application-by-id.result.ts';

export interface AdminActionGetTokenByIdForApplicationByIdUseCase {
    execute(
        command: AdminActionGetTokenByIdForApplicationByIdCommand
    ): Promise<AdminActionGetTokenByIdForApplicationByIdResult>;
}
