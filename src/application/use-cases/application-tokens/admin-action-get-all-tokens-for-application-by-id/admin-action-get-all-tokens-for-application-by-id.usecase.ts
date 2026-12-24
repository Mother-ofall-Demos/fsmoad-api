import type { AdminActionGetAllTokensForApplicationByIdCommand } from './admin-action-get-all-tokens-for-application-by-id.command.ts';
import type { AdminActionGetAllTokensForApplicationByIdResult } from './admin-action-get-all-tokens-for-application-by-id.result.ts';

export interface AdminActionGetAllTokensForApplicationByIdUseCase {
    execute(
        command: AdminActionGetAllTokensForApplicationByIdCommand
    ): Promise<AdminActionGetAllTokensForApplicationByIdResult>;
}
