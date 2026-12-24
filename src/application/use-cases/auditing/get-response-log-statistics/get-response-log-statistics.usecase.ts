import type { GetResponseLogStatisticsCommand } from './get-response-log-statistics.command.ts';
import type { GetResponseLogStatisticsResult } from './get-response-log-statistics.result.ts';

export interface GetResponseLogStatisticsUseCase {
    execute(command: GetResponseLogStatisticsCommand): Promise<GetResponseLogStatisticsResult>;
}
