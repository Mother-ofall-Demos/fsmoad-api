import type { RequestLogsRepositoryPort } from '../../../../domain/ports/request-logs-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/auditing/request/id.vo.ts';
import { toRequestLogDTO } from '../../../dtos/auditing/request-log.dto.ts';
import { LOG_RECORD_NOT_FOUND } from '../../../responses/auditing.responses.ts';
import type { GetRequestLogByIdCommand } from './get-request-log-by-id.command.ts';
import type { GetRequestLogByIdResult } from './get-request-log-by-id.result.ts';
import type { GetRequestLogByIdUseCase } from './get-request-log-by-id.usecase.ts';

export class GetRequestLogByIdHandler implements GetRequestLogByIdUseCase {
    private readonly requestLogsRepository: RequestLogsRepositoryPort;

    constructor({ requestLogsRepository }: { requestLogsRepository: RequestLogsRepositoryPort }) {
        this.requestLogsRepository = requestLogsRepository;
    }

    async execute(command: GetRequestLogByIdCommand): Promise<GetRequestLogByIdResult> {
        const logId = Id.from(command.logId);

        const log = await this.requestLogsRepository.findByIdForAdmin(logId);

        if (!log) {
            return failure(LOG_RECORD_NOT_FOUND);
        }

        return success(toRequestLogDTO(log));
    }
}
