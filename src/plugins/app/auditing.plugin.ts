import fp from 'fastify-plugin';

import { auditRequests } from '../../api/hooks/auditing/requests.hook.ts';
import { auditResponses } from '../../api/hooks/auditing/responses.hook.ts';
import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

declare module 'fastify' {
    interface FastifyInstance {
        trackAuditWrite(write: () => Promise<void>): Promise<void>;
        auditStats: { dropped: number; failed: number };
        drainResponseAudits(): Promise<void>;
    }
}

export default fp(
    async function auditingPlugin(app) {
        const pending = new Set<Promise<void>>();
        app.decorate('auditStats', { dropped: 0, failed: 0 });
        app.decorate('trackAuditWrite', (write: () => Promise<void>) => {
            if (pending.size >= 32) {
                const dropped = ++app.auditStats.dropped;
                if (dropped === 1 || dropped % 100 === 0) {
                    app.log.warn({ dropped }, 'Audit write capacity exceeded');
                }
                return Promise.resolve();
            }
            const operation = write();
            pending.add(operation);
            const forget = () => {
                pending.delete(operation);
            };
            void operation.then(forget, forget);
            return operation;
        });
        app.decorate('drainResponseAudits', async () => {
            while (pending.size > 0) {
                await Promise.allSettled(pending);
            }
        });

        // Capture only operational metadata, including validation failures.
        app.addHook('preValidation', auditRequests);
        // Rejections and short-circuit responses can bypass body parsing/preValidation.
        app.addHook('onError', async (request) => {
            await auditRequests(request);
        });
        app.addHook('onSend', async (request, _reply, payload) => {
            await auditRequests(request);
            return payload;
        });
        app.addHook('onRequestAbort', auditRequests);
        app.addHook('onTimeout', auditRequests);

        // Capture and audit responses after they are sent, including errors and short-circuited responses.
        app.addHook('onResponse', (request, reply, done) => {
            void auditResponses(request, reply);
            // Let the remaining response hooks release the request scope while auditing runs.
            done();
        });
    },
    // Install before external plugins create routes. DI is resolved only when a request arrives.
    { name: PLUGIN_NAMES.REQUEST_AUDITING, fastify: SUPPORTED_FASTIFY_VERSIONS }
);
