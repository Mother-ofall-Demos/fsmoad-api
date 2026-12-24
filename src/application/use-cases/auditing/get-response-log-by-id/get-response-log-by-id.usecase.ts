import type { GetResponseLogByIdCommand } from './get-response-log-by-id.command.ts';
import type { GetResponseLogByIdResult } from './get-response-log-by-id.result.ts';

export interface GetResponseLogByIdUseCase {
    execute(command: GetResponseLogByIdCommand): Promise<GetResponseLogByIdResult>;
}
