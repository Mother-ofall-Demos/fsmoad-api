import type { FastifyRequest } from 'fastify';

import { RequestAuditDecision } from '../../../application/services/auditing/request-audit-decision.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { withAuditScope } from './audit-scope.ts';
import { shouldLog } from './log-decision.ts';

declare module 'fastify' {
    interface FastifyContextConfig {
        /** Health probes start auditing without waiting for persistence. */
        waitForAudit?: boolean;
    }
}

const AUDIT_WAIT_TIMEOUT_MS = 250;
const auditWaits = new WeakMap<FastifyRequest, Promise<void>>();

/** Multiple lifecycle hooks can observe one request, including while its insert is pending. */
export async function auditRequests(request: FastifyRequest): Promise<void> {
    if (!shouldLog(request)) return;

    const pending = auditWaits.get(request);
    if (pending) return pending;

    const operation = request.server.trackAuditWrite(() => writeAudit(request));
    const wait =
        request.routeOptions.config?.waitForAudit === false
            ? Promise.resolve()
            : waitForAudit(operation, request);
    // Cache the bounded wait so later hooks cannot wait again on a stalled operation.
    auditWaits.set(request, wait);
    await wait;
}

async function waitForAudit(operation: Promise<void>, request: FastifyRequest): Promise<void> {
    let timer: ReturnType<typeof setTimeout> | undefined;
    try {
        await Promise.race([
            operation,
            new Promise<void>((resolve) => {
                timer = setTimeout(() => {
                    request.log.warn(
                        {
                            method: request.method,
                            routePattern: request.routeOptions.url,
                            waitMs: AUDIT_WAIT_TIMEOUT_MS,
                        },
                        'Audit persistence exceeded request wait budget'
                    );
                    resolve();
                }, AUDIT_WAIT_TIMEOUT_MS);
            }),
        ]);
    } finally {
        clearTimeout(timer);
    }
}

async function writeAudit(request: FastifyRequest): Promise<void> {
    try {
        const applicationId = request[APPLICATION_ID_REQUEST_PROPERTY];
        const decision = RequestAuditDecision.fromRequest({
            requestId: request.id,
            applicationId,
            method: request.method,
            is404: request.is404,
            routePattern: request.routeOptions.url,
            action: request.routeOptions.schema?.action,
            params: request.params,
            query: request.query,
        });

        await withAuditScope(request, (scope) =>
            scope.resolve('createRequestLogHandler').execute(decision)
        );
    } catch (error) {
        request.server.auditStats.failed++;
        request.log.warn(
            { err: error, method: request.method, routePattern: request.routeOptions.url },
            'Audit log write failed'
        );
    }
}
