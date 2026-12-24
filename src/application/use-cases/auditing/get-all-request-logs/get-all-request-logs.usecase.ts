import type { GetAllRequestLogsCommand } from './get-all-request-logs.command.ts';
import type { GetAllRequestLogsResult } from './get-all-request-logs.result.ts';

export interface GetAllRequestLogsUseCase {
    execute(command: GetAllRequestLogsCommand): Promise<GetAllRequestLogsResult>;
}
