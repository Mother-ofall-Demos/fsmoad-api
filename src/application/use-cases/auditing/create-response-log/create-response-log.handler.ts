import { ResponseLog } from '../../../../domain/entities/auditing/response/log.entity.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { ResponseLogsRepositoryPort } from '../../../../domain/ports/response-logs-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../../domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../../domain/value-objects/auditing/method.vo.ts';
import { ContentLength } from '../../../../domain/value-objects/auditing/response/content-length.vo.ts';
import { ContentType } from '../../../../domain/value-objects/auditing/response/content-type.vo.ts';
import { Level } from '../../../../domain/value-objects/auditing/response/level.vo.ts';
import { Message } from '../../../../domain/value-objects/auditing/response/message.vo.ts';
import { ResponseTime } from '../../../../domain/value-objects/auditing/response/response-time.vo.ts';
import { StatusCode } from '../../../../domain/value-objects/auditing/response/status-code.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { RequestId } from '../../../../domain/value-objects/request-id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import type { CreateResponseLogCommand } from './create-response-log.command.ts';
import type { CreateResponseLogUseCase } from './create-response-log.usecase.ts';

interface Dependencies {
    responseLogsRepository: ResponseLogsRepositoryPort;
    idGenerator: IdGeneratorPort;
    utcDateService: UtcDatePort;
}

export class CreateResponseLogHandler implements CreateResponseLogUseCase {
    private readonly responseLogsRepository: ResponseLogsRepositoryPort;
    private readonly dependencies: Pick<Dependencies, 'idGenerator' | 'utcDateService'>;

    constructor({ responseLogsRepository, idGenerator, utcDateService }: Dependencies) {
        this.responseLogsRepository = responseLogsRepository;
        this.dependencies = { idGenerator, utcDateService };
    }

    async execute(command: CreateResponseLogCommand): Promise<void> {
        const applicationId =
            command.applicationId === null ? null : ApplicationId.from(command.applicationId);
        const properties = {
            applicationId,
            requestId: RequestId.from(command.requestId),
            method: Method.from(command.method),
            endpoint: Endpoint.from(command.endpoint),
            level: Level.from(command.level),
            statusCode: StatusCode.from(command.statusCode),
            responseTime: ResponseTime.from(command.responseTime),
            contentLength: ContentLength.from(command.contentLength),
            contentType: ContentType.from(command.contentType),
            message: Message.from(command.message),
            workspaceId:
                command.workspaceId === null ? null : WorkspaceId.from(command.workspaceId),
            fileId: command.fileId === null ? null : FileId.from(command.fileId),
        };
        const log = ResponseLog.create(properties, this.dependencies);

        try {
            await this.insert(log);
        } catch (error) {
            // A resource can be physically removed while the completed response is being audited.
            if (!(error instanceof EntityNotFoundError)) {
                throw error;
            }
            await this.insert(
                ResponseLog.from({
                    ...properties,
                    id: log.id,
                    timestamp: log.timestamp,
                    applicationId: error.entity === 'Application' ? null : applicationId,
                    workspaceId: null,
                    fileId: null,
                    application: null,
                    workspace: null,
                    file: null,
                })
            );
        }
    }

    private insert(log: ResponseLog): Promise<ResponseLog> {
        return log.applicationId === null
            ? this.responseLogsRepository.insertForAdmin(log)
            : this.responseLogsRepository.insert(log.applicationId, log);
    }
}
