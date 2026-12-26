import type { Application } from '../../../src/domain/entities/application/application.entity.ts';
import { RequestLog } from '../../../src/domain/entities/auditing/request/log.entity.ts';
import type { RequestLogRecord } from '../../../src/domain/schemas/auditing/request.schema.ts';
import type { RequestLogStatisticsAggregation } from '../../../src/domain/schemas/auditing/request-log-statistics.schema.ts';
import { Action } from '../../../src/domain/value-objects/auditing/request/action.vo.ts';
import { Details } from '../../../src/domain/value-objects/auditing/request/details.vo.ts';
import { Id } from '../../../src/domain/value-objects/auditing/request/id.vo.ts';
import { createApplicationRelation } from './application.helper.ts';
import { createAuditProperties, createMethodStatistics } from './auditing.helper.ts';

export function createRequestLogStatistics(
    overrides: Partial<RequestLogStatisticsAggregation> = {}
): RequestLogStatisticsAggregation {
    return {
        overview: {
            totalRequests: 0,
            uniqueRequestIds: 0,
            uniqueApplications: 0,
            uniqueEndpoints: 0,
            uniqueActions: 0,
            requestsWithApplication: 0,
            requestsWithoutApplication: 0,
        },
        byMethod: createMethodStatistics(),
        byEndpoint: [],
        byAction: [],
        byApplication: [],
        traffic: {
            averageRequestsPerSecond: 0,
            averageRequestsPerMinute: 0,
            averageRequestsPerHour: 0,
            peakRequestsPerMinute: 0,
            peakRequestsPerHour: 0,
        },
        requestDetails: {
            withBody: 0,
            withoutBody: 0,
            withQueryParams: 0,
            withoutQueryParams: 0,
            withPathParams: 0,
            withoutPathParams: 0,
        },
        timeSeries: { interval: 'hour', data: [] },
        ...overrides,
    };
}

export function createRequestLogRecord(
    overrides: Partial<RequestLogRecord> = {}
): RequestLogRecord {
    return {
        id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
        requestId: 'request-8b376e46-c2fc-4f75-a224-5e11f8cf0401',
        method: 'PATCH',
        action: 'update-file-by-id',
        endpoint: '/files/:fileId',
        details: {
            actualEndpoint: '/files/42',
            pathParams: { fileId: '42' },
            queryParams: { notify: true, tags: ['example', null] },
            body: { name: 'Updated file' },
        },
        timestamp: new Date('2026-12-16T10:00:00.000Z'),
        ...overrides,
    };
}

type RequestLogOverrides = Partial<RequestLogRecord> & {
    application?: Application | null;
};

export function createRequestLogProperties(
    overrides: RequestLogOverrides = {}
): Parameters<typeof RequestLog.from>[0] {
    const { application, ...recordOverrides } = overrides;
    const record = createRequestLogRecord(recordOverrides);
    return {
        id: Id.from(record.id),
        ...createAuditProperties(record),
        application: createApplicationRelation(record.applicationId, application),
        action: Action.from(record.action),
        details: Details.from(record.details),
    };
}

export function createRequestLog(overrides: RequestLogOverrides = {}): RequestLog {
    return RequestLog.from(createRequestLogProperties(overrides));
}
