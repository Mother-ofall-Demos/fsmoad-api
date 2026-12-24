import type { GetRequestLogStatisticsCommand } from './get-request-log-statistics.command.ts';
import type { GetRequestLogStatisticsResult } from './get-request-log-statistics.result.ts';

export interface GetRequestLogStatisticsUseCase {
    execute(command: GetRequestLogStatisticsCommand): Promise<GetRequestLogStatisticsResult>;
}
