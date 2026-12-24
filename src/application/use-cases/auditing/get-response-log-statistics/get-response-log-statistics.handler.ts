import type { ResponseLogsRepositoryPort } from '../../../../domain/ports/response-logs-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { ResponseLogStatisticsQuerySchema } from '../../../../domain/schemas/auditing/response-log-statistics.schema.ts';
import type { GetResponseLogStatisticsCommand } from './get-response-log-statistics.command.ts';
import type { GetResponseLogStatisticsResult } from './get-response-log-statistics.result.ts';
import type { GetResponseLogStatisticsUseCase } from './get-response-log-statistics.usecase.ts';

export class GetResponseLogStatisticsHandler implements GetResponseLogStatisticsUseCase {
    private readonly responseLogsRepository: ResponseLogsRepositoryPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        responseLogsRepository,
        utcDateService,
    }: {
        responseLogsRepository: ResponseLogsRepositoryPort;
        utcDateService: UtcDatePort;
    }) {
        this.responseLogsRepository = responseLogsRepository;
        this.utcDateService = utcDateService;
    }

    async execute(
        command: GetResponseLogStatisticsCommand
    ): Promise<GetResponseLogStatisticsResult> {
        const { dateFrom, dateTo } = ResponseLogStatisticsQuerySchema.parse(command);
        const day = 86_400_000;
        const today = new Date(this.utcDateService.now());
        today.setUTCHours(0, 0, 0, 0);
        const from = dateFrom ?? (dateTo === undefined ? today : new Date(dateTo.getTime() - day));
        const to = dateTo ?? new Date(from.getTime() + day);

        const statistics = await this.responseLogsRepository.getStatisticsForAdmin({
            dateFrom: from,
            dateTo: to,
        });
        return {
            period: { from: from.toISOString(), to: to.toISOString() },
            ...statistics,
            generatedAt: this.utcDateService.now().toISOString(),
        };
    }
}
