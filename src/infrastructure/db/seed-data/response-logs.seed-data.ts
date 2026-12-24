import type { ResponseLogRecord } from '../../../domain/schemas/auditing/response.schema.ts';
import { DEMO_FILE_WORKSPACE, DEMO_FILES } from './files.seed-data.ts';
import { DEMO_REQUEST_LOGS } from './request-logs.seed-data.ts';

/** Synthetic responses correlate with the request fixtures and use stable IDs for targeted undo. */
export const DEMO_RESPONSE_LOGS = [
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0501',
        requestId: DEMO_REQUEST_LOGS[0].requestId,
        applicationId: DEMO_REQUEST_LOGS[0].applicationId,
        workspaceId: DEMO_FILE_WORKSPACE.id,
        fileId: DEMO_FILES[0].id,
        method: 'GET',
        endpoint: '/storage',
        level: 'info',
        statusCode: 200,
        responseTime: 1.25,
        contentLength: '128',
        contentType: 'application/json',
        message: 'Synthetic storage response',
    },
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0502',
        requestId: DEMO_REQUEST_LOGS[1].requestId,
        applicationId: DEMO_REQUEST_LOGS[1].applicationId,
        workspaceId: null,
        fileId: null,
        method: 'GET',
        endpoint: '/workspaces',
        level: 'warn',
        statusCode: 403,
        responseTime: 0.5,
        contentLength: '0',
        contentType: 'application/json',
        message: 'Synthetic rejected response',
    },
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0503',
        requestId: DEMO_REQUEST_LOGS[2].requestId,
        applicationId: null,
        workspaceId: null,
        fileId: null,
        method: 'GET',
        endpoint: '/storage',
        level: 'error',
        statusCode: 401,
        responseTime: 0,
        contentLength: '0',
        contentType: 'application/json',
        message: 'Synthetic unauthenticated response',
    },
] as const satisfies readonly Omit<ResponseLogRecord, 'timestamp'>[];
