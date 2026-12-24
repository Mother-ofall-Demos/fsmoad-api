import type { ResponseLevel } from '../../../../domain/types/auditing/response/response-level.type.ts';

export interface CreateResponseLogCommand {
    requestId: string;
    applicationId: string | null;
    workspaceId: string | null;
    fileId: string | null;
    method: string;
    endpoint: string;
    level: ResponseLevel;
    statusCode: number;
    responseTime: number;
    contentLength: bigint;
    contentType: string;
    message: string;
}
