import type { AdminActionCreateTokenForApplicationByIdCommand } from './admin-action-create-token-for-application-by-id.command.ts';
import type { AdminActionCreateTokenForApplicationByIdResult } from './admin-action-create-token-for-application-by-id.result.ts';

export interface AdminActionCreateTokenForApplicationByIdUseCase {
    execute(
        command: AdminActionCreateTokenForApplicationByIdCommand
    ): Promise<AdminActionCreateTokenForApplicationByIdResult>;
}
