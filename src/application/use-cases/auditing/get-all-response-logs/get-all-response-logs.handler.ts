import type {
    ResponseLogFilters,
    ResponseLogsRepositoryPort,
} from '../../../../domain/ports/response-logs-repository.port.ts';
import { mapCursorPaginatedResult } from '../../../../domain/shared/cursor-pagination.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../../domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../../domain/value-objects/auditing/method.vo.ts';
import { Level } from '../../../../domain/value-objects/auditing/response/level.vo.ts';
import { StatusCode } from '../../../../domain/value-objects/auditing/response/status-code.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toResponseLogDTO } from '../../../dtos/auditing/response-log.dto.ts';
import type { GetAllResponseLogsCommand } from './get-all-response-logs.command.ts';
import type { GetAllResponseLogsResult } from './get-all-response-logs.result.ts';
import type { GetAllResponseLogsUseCase } from './get-all-response-logs.usecase.ts';

export class GetAllResponseLogsHandler implements GetAllResponseLogsUseCase {
    private readonly responseLogsRepository: ResponseLogsRepositoryPort;

    constructor({
        responseLogsRepository,
    }: {
        responseLogsRepository: ResponseLogsRepositoryPort;
    }) {
        this.responseLogsRepository = responseLogsRepository;
    }

    async execute(command: GetAllResponseLogsCommand): Promise<GetAllResponseLogsResult> {
        const {
            qMessage,
            method,
            endpoint,
            applicationId,
            workspaceId,
            fileId,
            level,
            statusCode,
            dateFrom,
            dateTo,
        } = command.filters ?? {};
        const filters: ResponseLogFilters = {};
        if (qMessage !== undefined) filters.qMessage = qMessage;
        if (method !== undefined) filters.method = Method.from(method);
        if (endpoint !== undefined) filters.endpoint = Endpoint.from(endpoint);
        if (applicationId !== undefined) filters.applicationId = ApplicationId.from(applicationId);
        if (workspaceId !== undefined) filters.workspaceId = WorkspaceId.from(workspaceId);
        if (fileId !== undefined) filters.fileId = FileId.from(fileId);
        if (level !== undefined) filters.level = Level.from(level);
        if (statusCode !== undefined) filters.statusCode = StatusCode.from(statusCode);
        if (dateFrom !== undefined) filters.dateFrom = dateFrom;
        if (dateTo !== undefined) filters.dateTo = dateTo;

        const logs = await this.responseLogsRepository.getAllForAdmin(command.pagination, filters);

        return mapCursorPaginatedResult(logs, toResponseLogDTO);
    }
}
