import type { Application } from '../../../domain/entities/application/application.entity.ts';
import { RequestLog } from '../../../domain/entities/auditing/request/log.entity.ts';
import {
    type ApplicationRecord,
    ApplicationSchema,
} from '../../../domain/schemas/application/application.schema.ts';
import {
    type RequestLogDTOData,
    type RequestLogRecord,
    RequestLogRecordSchema,
} from '../../../domain/schemas/auditing/request.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../domain/value-objects/auditing/method.vo.ts';
import { Action } from '../../../domain/value-objects/auditing/request/action.vo.ts';
import { Details } from '../../../domain/value-objects/auditing/request/details.vo.ts';
import { Id } from '../../../domain/value-objects/auditing/request/id.vo.ts';
import { RequestId } from '../../../domain/value-objects/request-id.vo.ts';

const RequestLogWithApplicationRecordSchema = RequestLogRecordSchema.extend({
    application: ApplicationSchema.nullish(),
}).refine(
    (record) => record.application == null || record.applicationId === record.application.id,
    { message: 'Request log belongs to a different application' }
);

export function createRequestLogMapper(
    toDTO: (log: RequestLog) => RequestLogDTOData,
    applicationMapper: EntityMapper<Application, ApplicationRecord>
): EntityMapper<RequestLog, RequestLogRecord, RequestLogDTOData> {
    return {
        toDomain(record) {
            const parsed = RequestLogWithApplicationRecordSchema.parse(record);
            return RequestLog.from({
                id: Id.from(parsed.id),
                requestId: RequestId.from(parsed.requestId),
                method: Method.from(parsed.method),
                action: Action.from(parsed.action),
                endpoint: Endpoint.from(parsed.endpoint),
                details: Details.from(parsed.details),
                applicationId:
                    parsed.applicationId === null ? null : ApplicationId.from(parsed.applicationId),
                application:
                    parsed.application == null
                        ? null
                        : applicationMapper.toDomain(parsed.application),
                timestamp: new Date(parsed.timestamp),
            });
        },
        toPersistence(log) {
            return RequestLogRecordSchema.parse({
                id: log.id.value,
                requestId: log.requestId.value,
                method: log.method.value,
                action: log.action.value,
                endpoint: log.endpoint.value,
                details: {
                    actualEndpoint: log.details.actualEndpoint,
                    pathParams: log.details.pathParams,
                    queryParams: log.details.queryParams,
                    body: log.details.body,
                },
                applicationId: log.applicationId === null ? null : log.applicationId.value,
                timestamp: new Date(log.timestamp),
            });
        },
        toDTO,
    };
}
