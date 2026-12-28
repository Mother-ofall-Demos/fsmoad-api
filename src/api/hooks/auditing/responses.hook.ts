import { STATUS_CODES } from 'node:http';

import type { FastifyReply, FastifyRequest } from 'fastify';

import { resolveAuditContext } from '../../../application/services/auditing/audit-context.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { NonnegativeIntegerStringSchema } from '../../../domain/schemas/nonnegative-integer.schema.ts';
import { RESPONSE_LEVEL } from '../../../domain/types/auditing/response/response-level.type.ts';
import { withAuditScope } from './audit-scope.ts';
import { shouldLog } from './log-decision.ts';

function readContentLength(header: ReturnType<FastifyReply['getHeader']>): bigint {
    if (typeof header === 'number') {
        return Number.isSafeInteger(header) && header >= 0 ? BigInt(header) : 0n;
    }
    if (typeof header === 'string' && header.length > 38) return 0n;
    const parsed = NonnegativeIntegerStringSchema.safeParse(header);
    return parsed.success ? BigInt(parsed.data) : 0n;
}

function responseLevel(statusCode: number) {
    if (statusCode >= 500) {
        return RESPONSE_LEVEL.ERROR;
    }
    return statusCode >= 400 ? RESPONSE_LEVEL.WARN : RESPONSE_LEVEL.INFO;
}

export async function auditResponses(request: FastifyRequest, reply: FastifyReply): Promise<void> {
    if (!shouldLog(request)) return;

    // Fastify can also run onResponse after the raw response emits an error.
    if (!reply.raw.writableEnded || reply.raw.errored) {
        return;
    }

    await request.server.trackAuditWrite(() => writeResponseAudit(request, reply));
}

async function writeResponseAudit(request: FastifyRequest, reply: FastifyReply) {
    try {
        const { statusCode } = reply;
        const { requestId, applicationId, method, endpoint } = resolveAuditContext({
            requestId: request.id,
            applicationId: request[APPLICATION_ID_REQUEST_PROPERTY],
            method: request.method,
            is404: request.is404,
            routePattern: request.routeOptions.url,
        });
        const parameters = request.params as
            { workspaceId?: unknown; fileId?: unknown } | undefined;
        // Successful application routes have authorized the resources addressed by their path.
        const hasResource = applicationId !== null && statusCode >= 200 && statusCode < 300;
        // Workspace delete physically removes the addressed workspace before the response is sent.
        const workspaceId =
            hasResource && method !== 'DELETE' ? parameters?.workspaceId : undefined;
        const contentType = reply.getHeader('content-type');

        await withAuditScope(request, (scope) =>
            scope.resolve('createResponseLogHandler').execute({
                requestId,
                applicationId,
                method,
                endpoint,
                workspaceId: IdSchema.safeParse(workspaceId).data ?? null,
                fileId:
                    IdSchema.safeParse(hasResource ? parameters?.fileId : undefined).data ?? null,
                level: responseLevel(statusCode),
                statusCode,
                responseTime: reply.elapsedTime,
                contentLength: readContentLength(reply.getHeader('content-length')),
                contentType:
                    (typeof contentType === 'string' && contentType.slice(0, 128).trim()) ||
                    'unknown',
                message: STATUS_CODES[statusCode] ?? `HTTP ${statusCode}`,
            })
        );
    } catch (error) {
        request.server.auditStats.failed++;
        request.log.warn(
            { err: error, method: request.method, routePattern: request.routeOptions.url },
            'Response audit log write failed'
        );
    }
}
