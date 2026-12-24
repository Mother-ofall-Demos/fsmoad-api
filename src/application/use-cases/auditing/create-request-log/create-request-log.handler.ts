import { RequestLog } from '../../../../domain/entities/auditing/request/log.entity.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { RequestLogsRepositoryPort } from '../../../../domain/ports/request-logs-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { RequestDetailsSchema } from '../../../../domain/schemas/auditing/request.schema.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../../domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../../domain/value-objects/auditing/method.vo.ts';
import { Action } from '../../../../domain/value-objects/auditing/request/action.vo.ts';
import { Details } from '../../../../domain/value-objects/auditing/request/details.vo.ts';
import { RequestId } from '../../../../domain/value-objects/request-id.vo.ts';
import type { CreateRequestLogCommand } from './create-request-log.command.ts';
import type { CreateRequestLogUseCase } from './create-request-log.usecase.ts';

export class CreateRequestLogHandler implements CreateRequestLogUseCase {
    private readonly requestLogsRepository: RequestLogsRepositoryPort;
    private readonly idGenerator: IdGeneratorPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        requestLogsRepository,
        idGenerator,
        utcDateService,
    }: {
        requestLogsRepository: RequestLogsRepositoryPort;
        idGenerator: IdGeneratorPort;
        utcDateService: UtcDatePort;
    }) {
        this.requestLogsRepository = requestLogsRepository;
        this.idGenerator = idGenerator;
        this.utcDateService = utcDateService;
    }

    async execute(command: CreateRequestLogCommand): Promise<void> {
        const applicationId =
            command.applicationId === null ? null : ApplicationId.from(command.applicationId);
        const log = RequestLog.create(
            {
                applicationId,
                requestId: RequestId.from(command.requestId),
                method: Method.from(command.method),
                action: Action.from(command.action),
                endpoint: Endpoint.from(command.endpoint),
                details: Details.from(RequestDetailsSchema.parse(command.details)),
            },
            { idGenerator: this.idGenerator, utcDateService: this.utcDateService }
        );

        await (applicationId === null
            ? this.requestLogsRepository.insertForSystem(log)
            : this.requestLogsRepository.insert(applicationId, log));
    }
}
