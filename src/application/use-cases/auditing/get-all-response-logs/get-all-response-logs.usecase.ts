import type { GetAllResponseLogsCommand } from './get-all-response-logs.command.ts';
import type { GetAllResponseLogsResult } from './get-all-response-logs.result.ts';

export interface GetAllResponseLogsUseCase {
    execute(command: GetAllResponseLogsCommand): Promise<GetAllResponseLogsResult>;
}
