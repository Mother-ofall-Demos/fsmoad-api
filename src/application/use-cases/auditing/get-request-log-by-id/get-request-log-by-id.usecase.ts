import type { GetRequestLogByIdCommand } from './get-request-log-by-id.command.ts';
import type { GetRequestLogByIdResult } from './get-request-log-by-id.result.ts';

export interface GetRequestLogByIdUseCase {
    execute(command: GetRequestLogByIdCommand): Promise<GetRequestLogByIdResult>;
}
