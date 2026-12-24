import type { AdminActionGetAllTokensCommand } from './admin-action-get-all-tokens.command.ts';
import type { AdminActionGetAllTokensResult } from './admin-action-get-all-tokens.result.ts';

export interface AdminActionGetAllTokensUseCase {
    execute(command: AdminActionGetAllTokensCommand): Promise<AdminActionGetAllTokensResult>;
}
