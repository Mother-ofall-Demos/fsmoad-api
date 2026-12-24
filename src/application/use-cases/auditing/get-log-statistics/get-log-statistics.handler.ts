import type { GetRequestLogStatisticsUseCase } from '../get-request-log-statistics/get-request-log-statistics.usecase.ts';
import type { GetResponseLogStatisticsUseCase } from '../get-response-log-statistics/get-response-log-statistics.usecase.ts';
import type { GetLogStatisticsCommand } from './get-log-statistics.command.ts';
import type { GetLogStatisticsResult } from './get-log-statistics.result.ts';
import type { GetLogStatisticsUseCase } from './get-log-statistics.usecase.ts';

export class GetLogStatisticsHandler implements GetLogStatisticsUseCase {
    private readonly getRequestLogStatisticsHandler: GetRequestLogStatisticsUseCase;
    private readonly getResponseLogStatisticsHandler: GetResponseLogStatisticsUseCase;

    constructor({
        getRequestLogStatisticsHandler,
        getResponseLogStatisticsHandler,
    }: {
        getRequestLogStatisticsHandler: GetRequestLogStatisticsUseCase;
        getResponseLogStatisticsHandler: GetResponseLogStatisticsUseCase;
    }) {
        this.getRequestLogStatisticsHandler = getRequestLogStatisticsHandler;
        this.getResponseLogStatisticsHandler = getResponseLogStatisticsHandler;
    }

    async execute(command: GetLogStatisticsCommand): Promise<GetLogStatisticsResult> {
        const [requests, responses] = await Promise.all([
            this.getRequestLogStatisticsHandler.execute(command),
            this.getResponseLogStatisticsHandler.execute(command),
        ]);

        return { requests, responses };
    }
}
