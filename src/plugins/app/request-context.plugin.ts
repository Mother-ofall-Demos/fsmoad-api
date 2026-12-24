import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

export default fp(
    async function requestContextPlugin(app) {
        // The server generates IDs instead of trusting client input; expose the ID for support/debugging.
        app.addHook('onRequest', async (request, reply) => {
            reply.header('X-Request-Id', request.id);
        });
    },
    { name: PLUGIN_NAMES.REQUEST_CONTEXT, fastify: SUPPORTED_FASTIFY_VERSIONS }
);
