import type { Application } from '../../../domain/entities/application/application.entity.ts';
import { ResponseLog } from '../../../domain/entities/auditing/response/log.entity.ts';
import type { File } from '../../../domain/entities/file/file.entity.ts';
import type { Workspace } from '../../../domain/entities/workspace/workspace.entity.ts';
import {
    type ApplicationRecord,
    ApplicationSchema,
} from '../../../domain/schemas/application/application.schema.ts';
import {
    type ResponseLogDTOData,
    type ResponseLogRecord,
    ResponseLogRecordSchema,
} from '../../../domain/schemas/auditing/response.schema.ts';
import { type FileRecord, FileSchema } from '../../../domain/schemas/file/file.schema.ts';
import {
    type WorkspaceRecord,
    WorkspaceSchema,
} from '../../../domain/schemas/workspace/workspace.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../domain/value-objects/auditing/method.vo.ts';
import { ContentLength } from '../../../domain/value-objects/auditing/response/content-length.vo.ts';
import { ContentType } from '../../../domain/value-objects/auditing/response/content-type.vo.ts';
import { Id } from '../../../domain/value-objects/auditing/response/id.vo.ts';
import { Level } from '../../../domain/value-objects/auditing/response/level.vo.ts';
import { Message } from '../../../domain/value-objects/auditing/response/message.vo.ts';
import { ResponseTime } from '../../../domain/value-objects/auditing/response/response-time.vo.ts';
import { StatusCode } from '../../../domain/value-objects/auditing/response/status-code.vo.ts';
import { Id as FileId } from '../../../domain/value-objects/file/id.vo.ts';
import { RequestId } from '../../../domain/value-objects/request-id.vo.ts';
import { Id as WorkspaceId } from '../../../domain/value-objects/workspace/id.vo.ts';

const ResponseLogWithRelationsRecordSchema = ResponseLogRecordSchema.extend({
    application: ApplicationSchema.nullish(),
    workspace: WorkspaceSchema.nullish(),
    file: FileSchema.extend({ workspace: WorkspaceSchema.nullish() }).nullish(),
})
    .refine(
        (record) => record.application == null || record.applicationId === record.application.id,
        { message: 'Response log belongs to a different application' }
    )
    .refine(
        (record) =>
            record.workspace == null ||
            (record.workspaceId === record.workspace.id &&
                (record.applicationId === null ||
                    record.applicationId === record.workspace.applicationId)),
        { message: 'Response log belongs to a different workspace or application' }
    )
    .refine(
        (record) =>
            record.file == null ||
            (record.fileId === record.file.id &&
                (record.applicationId === null ||
                    record.applicationId === record.file.applicationId)),
        { message: 'Response log belongs to a different file or application' }
    );

export function createResponseLogMapper(
    toDTO: (log: ResponseLog) => ResponseLogDTOData,
    applicationMapper: EntityMapper<Application, ApplicationRecord>,
    workspaceMapper: EntityMapper<Workspace, WorkspaceRecord>,
    fileMapper: EntityMapper<File, FileRecord>
): EntityMapper<ResponseLog, ResponseLogRecord, ResponseLogDTOData> {
    return {
        toDomain(record) {
            const parsed = ResponseLogWithRelationsRecordSchema.parse(record);
            return ResponseLog.from({
                id: Id.from(parsed.id),
                requestId: RequestId.from(parsed.requestId),
                applicationId:
                    parsed.applicationId === null ? null : ApplicationId.from(parsed.applicationId),
                workspaceId:
                    parsed.workspaceId === null ? null : WorkspaceId.from(parsed.workspaceId),
                fileId: parsed.fileId === null ? null : FileId.from(parsed.fileId),
                method: Method.from(parsed.method),
                endpoint: Endpoint.from(parsed.endpoint),
                level: Level.from(parsed.level),
                statusCode: StatusCode.from(parsed.statusCode),
                responseTime: ResponseTime.from(parsed.responseTime),
                contentLength: ContentLength.from(BigInt(parsed.contentLength)),
                contentType: ContentType.from(parsed.contentType),
                message: Message.from(parsed.message),
                timestamp: new Date(parsed.timestamp),
                application:
                    parsed.application == null
                        ? null
                        : applicationMapper.toDomain(parsed.application),
                workspace:
                    parsed.workspace == null ? null : workspaceMapper.toDomain(parsed.workspace),
                file: parsed.file == null ? null : fileMapper.toDomain(parsed.file),
            });
        },
        toPersistence(log) {
            return ResponseLogRecordSchema.parse({
                id: log.id.value,
                requestId: log.requestId.value,
                applicationId: log.applicationId === null ? null : log.applicationId.value,
                workspaceId: log.workspaceId === null ? null : log.workspaceId.value,
                fileId: log.fileId === null ? null : log.fileId.value,
                method: log.method.value,
                endpoint: log.endpoint.value,
                level: log.level.value,
                statusCode: log.statusCode.value,
                responseTime: log.responseTime.value,
                contentLength: log.contentLength.value.toString(),
                contentType: log.contentType.value,
                message: log.message.value,
                timestamp: new Date(log.timestamp),
            });
        },
        toDTO,
    };
}
