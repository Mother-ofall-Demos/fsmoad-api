import type { ResponseLogsRepositoryPort } from '../../../../domain/ports/response-logs-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/auditing/response/id.vo.ts';
import { toResponseLogDTO } from '../../../dtos/auditing/response-log.dto.ts';
import { LOG_RECORD_NOT_FOUND } from '../../../responses/auditing.responses.ts';
import type { GetResponseLogByIdCommand } from './get-response-log-by-id.command.ts';
import type { GetResponseLogByIdResult } from './get-response-log-by-id.result.ts';
import type { GetResponseLogByIdUseCase } from './get-response-log-by-id.usecase.ts';

export class GetResponseLogByIdHandler implements GetResponseLogByIdUseCase {
    private readonly responseLogsRepository: ResponseLogsRepositoryPort;

    constructor({
        responseLogsRepository,
    }: {
        responseLogsRepository: ResponseLogsRepositoryPort;
    }) {
        this.responseLogsRepository = responseLogsRepository;
    }

    async execute(command: GetResponseLogByIdCommand): Promise<GetResponseLogByIdResult> {
        const logId = Id.from(command.logId);

        const log = await this.responseLogsRepository.findByIdForAdmin(logId);

        if (!log) {
            return failure(LOG_RECORD_NOT_FOUND);
        }

        return success(toResponseLogDTO(log));
    }
}
