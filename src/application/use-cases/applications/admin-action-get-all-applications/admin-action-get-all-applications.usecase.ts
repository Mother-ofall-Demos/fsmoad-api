import type { AdminActionGetAllApplicationsCommand } from './admin-action-get-all-applications.command.ts';
import type { AdminActionGetAllApplicationsResult } from './admin-action-get-all-applications.result.ts';

export interface AdminActionGetAllApplicationsUseCase {
    execute(
        command: AdminActionGetAllApplicationsCommand
    ): Promise<AdminActionGetAllApplicationsResult>;
}
