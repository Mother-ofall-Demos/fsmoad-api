import type {
    RequestLogFilters,
    RequestLogsRepositoryPort,
} from '../../../../domain/ports/request-logs-repository.port.ts';
import { mapCursorPaginatedResult } from '../../../../domain/shared/cursor-pagination.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../../domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../../domain/value-objects/auditing/method.vo.ts';
import { toRequestLogDTO } from '../../../dtos/auditing/request-log.dto.ts';
import type { GetAllRequestLogsCommand } from './get-all-request-logs.command.ts';
import type { GetAllRequestLogsResult } from './get-all-request-logs.result.ts';
import type { GetAllRequestLogsUseCase } from './get-all-request-logs.usecase.ts';

export class GetAllRequestLogsHandler implements GetAllRequestLogsUseCase {
    private readonly requestLogsRepository: RequestLogsRepositoryPort;

    constructor({ requestLogsRepository }: { requestLogsRepository: RequestLogsRepositoryPort }) {
        this.requestLogsRepository = requestLogsRepository;
    }

    async execute(command: GetAllRequestLogsCommand): Promise<GetAllRequestLogsResult> {
        const { qAction, method, endpoint, applicationId, dateFrom, dateTo } =
            command.filters ?? {};
        const filters: RequestLogFilters = {};
        if (qAction !== undefined) filters.qAction = qAction;
        if (method !== undefined) filters.method = Method.from(method);
        if (endpoint !== undefined) filters.endpoint = Endpoint.from(endpoint);
        if (applicationId !== undefined) filters.applicationId = ApplicationId.from(applicationId);
        if (dateFrom !== undefined) filters.dateFrom = dateFrom;
        if (dateTo !== undefined) filters.dateTo = dateTo;

        const logs = await this.requestLogsRepository.getAllForAdmin(command.pagination, filters);

        return mapCursorPaginatedResult(logs, toRequestLogDTO);
    }
}
