import type { Application } from '../../../src/domain/entities/application/application.entity.ts';
import { ResponseLog } from '../../../src/domain/entities/auditing/response/log.entity.ts';
import type { File } from '../../../src/domain/entities/file/file.entity.ts';
import type { Workspace } from '../../../src/domain/entities/workspace/workspace.entity.ts';
import type { ResponseLogRecord } from '../../../src/domain/schemas/auditing/response.schema.ts';
import type { ResponseLogStatisticsAggregation } from '../../../src/domain/schemas/auditing/response-log-statistics.schema.ts';
import { ContentLength } from '../../../src/domain/value-objects/auditing/response/content-length.vo.ts';
import { ContentType } from '../../../src/domain/value-objects/auditing/response/content-type.vo.ts';
import { Id } from '../../../src/domain/value-objects/auditing/response/id.vo.ts';
import { Level } from '../../../src/domain/value-objects/auditing/response/level.vo.ts';
import { Message } from '../../../src/domain/value-objects/auditing/response/message.vo.ts';
import { ResponseTime } from '../../../src/domain/value-objects/auditing/response/response-time.vo.ts';
import { StatusCode } from '../../../src/domain/value-objects/auditing/response/status-code.vo.ts';
import { Id as FileId } from '../../../src/domain/value-objects/file/id.vo.ts';
import { Id as WorkspaceId } from '../../../src/domain/value-objects/workspace/id.vo.ts';
import { createAuditProperties, createMethodStatistics } from './auditing.helper.ts';

export function createResponseLogStatistics(
    overrides: Partial<ResponseLogStatisticsAggregation> = {}
): ResponseLogStatisticsAggregation {
    return {
        totalLogs: 0,
        byLevel: { trace: 0, debug: 0, info: 0, warn: 0, error: 0, fatal: 0 },
        byCategory: { access: 0, operational: 0, audit: 0 },
        http: {
            totalRequests: 0,
            successfulRequests: 0,
            redirectedRequests: 0,
            clientErrors: 0,
            serverErrors: 0,
            errorRate: 0,
            byMethod: createMethodStatistics(),
            byStatusCode: {},
            responseTime: { average: 0, min: 0, max: 0, p50: 0, p95: 0, p99: 0 },
        },
        storage: { totalBytesReceived: '0', totalBytesSent: '0' },
        ...overrides,
    };
}

export function createResponseLogRecord(
    overrides: Partial<ResponseLogRecord> = {}
): ResponseLogRecord {
    return {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0501',
        requestId: 'request-8b376e46-c2fc-4f75-a224-5e11f8cf0401',
        applicationId: 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9',
        workspaceId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        fileId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc80',
        method: 'GET',
        endpoint: '/files/:fileId',
        level: 'info',
        statusCode: 200,
        responseTime: 12.75,
        contentLength: '9007199254740993',
        contentType: 'application/pdf',
        message: 'File served',
        timestamp: new Date('2026-12-16T10:00:00.000Z'),
        ...overrides,
    };
}

type ResponseLogOverrides = Partial<ResponseLogRecord> & {
    application?: Application | null;
    workspace?: Workspace | null;
    file?: File | null;
};

export function createResponseLogProperties(
    overrides: ResponseLogOverrides = {}
): Parameters<typeof ResponseLog.from>[0] {
    const { application = null, workspace = null, file = null, ...recordOverrides } = overrides;
    const record = createResponseLogRecord(recordOverrides);
    return {
        id: Id.from(record.id),
        ...createAuditProperties(record),
        workspaceId: record.workspaceId === null ? null : WorkspaceId.from(record.workspaceId),
        fileId: record.fileId === null ? null : FileId.from(record.fileId),
        level: Level.from(record.level),
        statusCode: StatusCode.from(record.statusCode),
        responseTime: ResponseTime.from(record.responseTime),
        contentLength: ContentLength.from(BigInt(record.contentLength)),
        contentType: ContentType.from(record.contentType),
        message: Message.from(record.message),
        application,
        workspace,
        file,
    };
}

export function createResponseLog(overrides: ResponseLogOverrides = {}): ResponseLog {
    return ResponseLog.from(createResponseLogProperties(overrides));
}
