import type { RequestLogRecord } from '../../../../domain/schemas/auditing/request.schema.ts';

export interface CreateRequestLogCommand {
    requestId: string;
    applicationId: string | null;
    method: string;
    action: string;
    endpoint: string;
    details: RequestLogRecord['details'];
}
