import type { RequestLogRecord } from '../../../domain/schemas/auditing/request.schema.ts';
import { DEMO_APPLICATIONS } from './applications.seed-data.ts';

/** Synthetic request details and stable IDs allow undo without touching other audit records. */
export const DEMO_REQUEST_LOGS = [
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0301',
        requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0401',
        applicationId: DEMO_APPLICATIONS[0].id,
        method: 'GET',
        action: 'get-application-storage',
        endpoint: '/storage',
        details: { actualEndpoint: '/storage', pathParams: {}, queryParams: {}, body: null },
    },
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0302',
        requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0402',
        applicationId: DEMO_APPLICATIONS[1].id,
        method: 'GET',
        action: 'get-all-workspaces',
        endpoint: '/workspaces',
        details: {
            actualEndpoint: '/workspaces',
            pathParams: {},
            queryParams: { page: 1, limit: 20 },
            body: null,
        },
    },
    {
        id: '9b376e46-c2fc-4f75-a224-5e11f8cf0303',
        requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0403',
        applicationId: null,
        method: 'GET',
        action: 'get-application-storage',
        endpoint: '/storage',
        details: { actualEndpoint: '/storage', pathParams: {}, queryParams: {}, body: null },
    },
] as const satisfies readonly Omit<RequestLogRecord, 'timestamp'>[];
