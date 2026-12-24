import type { GetLogStatisticsCommand } from './get-log-statistics.command.ts';
import type { GetLogStatisticsResult } from './get-log-statistics.result.ts';

export interface GetLogStatisticsUseCase {
    execute(command: GetLogStatisticsCommand): Promise<GetLogStatisticsResult>;
}
