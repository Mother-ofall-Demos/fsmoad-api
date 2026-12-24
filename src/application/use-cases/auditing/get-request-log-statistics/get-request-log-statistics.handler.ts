import type { RequestLogsRepositoryPort } from '../../../../domain/ports/request-logs-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import {
    REQUEST_LOG_STATISTICS_INTERVAL_MS,
    RequestLogStatisticsQuerySchema,
} from '../../../../domain/schemas/auditing/request-log-statistics.schema.ts';
import { REQUEST_LOG_STATISTICS_INTERVAL } from '../../../../domain/types/auditing/request-log-statistics-interval.type.ts';
import type { GetRequestLogStatisticsCommand } from './get-request-log-statistics.command.ts';
import type { GetRequestLogStatisticsResult } from './get-request-log-statistics.result.ts';
import type { GetRequestLogStatisticsUseCase } from './get-request-log-statistics.usecase.ts';

export class GetRequestLogStatisticsHandler implements GetRequestLogStatisticsUseCase {
    private readonly requestLogsRepository: RequestLogsRepositoryPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        requestLogsRepository,
        utcDateService,
    }: {
        requestLogsRepository: RequestLogsRepositoryPort;
        utcDateService: UtcDatePort;
    }) {
        this.requestLogsRepository = requestLogsRepository;
        this.utcDateService = utcDateService;
    }

    async execute(command: GetRequestLogStatisticsCommand): Promise<GetRequestLogStatisticsResult> {
        const { dateFrom, dateTo, interval } = RequestLogStatisticsQuerySchema.parse(command);
        const day = REQUEST_LOG_STATISTICS_INTERVAL_MS[REQUEST_LOG_STATISTICS_INTERVAL.DAY];
        const today = new Date(this.utcDateService.now());
        today.setUTCHours(0, 0, 0, 0);
        const from = dateFrom ?? (dateTo === undefined ? today : new Date(dateTo.getTime() - day));
        const to = dateTo ?? new Date(from.getTime() + day);

        const statistics = await this.requestLogsRepository.getStatisticsForAdmin({
            dateFrom: from,
            dateTo: to,
            interval,
        });
        return {
            period: { from: from.toISOString(), to: to.toISOString() },
            ...statistics,
            generatedAt: this.utcDateService.now().toISOString(),
        };
    }
}
