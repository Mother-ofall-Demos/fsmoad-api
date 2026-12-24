import fp from 'fastify-plugin';

import { auditRequests } from '../../api/hooks/auditing/requests.hook.ts';
import { auditResponses } from '../../api/hooks/auditing/responses.hook.ts';
import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

declare module 'fastify' {
    interface FastifyInstance {
        drainResponseAudits(): Promise<void>;
    }
}

export default fp(
    async function auditingPlugin(app) {
        const pendingResponseAudits = new Set<Promise<void>>();
        app.decorate('drainResponseAudits', async () => {
            while (pendingResponseAudits.size > 0) {
                await Promise.allSettled(pendingResponseAudits);
            }
        });

        // Capture parsed input before route validation can transform it.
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
            const operation = auditResponses(request, reply);
            pendingResponseAudits.add(operation);
            const forget = () => {
                pendingResponseAudits.delete(operation);
            };
            void operation.then(forget, forget);
            // Let the remaining response hooks release the request scope while auditing runs.
            done();
        });
    },
    // Install before external plugins create routes. DI is resolved only when a request arrives.
    { name: PLUGIN_NAMES.REQUEST_AUDITING, fastify: SUPPORTED_FASTIFY_VERSIONS }
);
