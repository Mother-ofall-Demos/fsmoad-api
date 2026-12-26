import type { RequestLogRecord } from '../../../src/domain/schemas/auditing/request.schema.ts';
import {
    HTTP_METHODS,
    type HttpMethod,
} from '../../../src/domain/types/auditing/http-method.type.ts';
import { Id as ApplicationId } from '../../../src/domain/value-objects/application/id.vo.ts';
import { Endpoint } from '../../../src/domain/value-objects/auditing/endpoint.vo.ts';
import { Method } from '../../../src/domain/value-objects/auditing/method.vo.ts';
import { RequestId } from '../../../src/domain/value-objects/request-id.vo.ts';

export function createAuditProperties(
    record: Pick<
        RequestLogRecord,
        'requestId' | 'applicationId' | 'method' | 'endpoint' | 'timestamp'
    >
) {
    return {
        requestId: RequestId.from(record.requestId),
        applicationId:
            record.applicationId === null ? null : ApplicationId.from(record.applicationId),
        method: Method.from(record.method),
        endpoint: Endpoint.from(record.endpoint),
        timestamp: record.timestamp,
    };
}

export function createMethodStatistics(): Record<HttpMethod, number> {
    return Object.fromEntries(Object.values(HTTP_METHODS).map((method) => [method, 0])) as Record<
        HttpMethod,
        number
    >;
}
