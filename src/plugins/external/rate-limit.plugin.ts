import rateLimit from '@fastify/rate-limit';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

export default fp(
    async function rateLimitPlugin(app) {
        await app.register(rateLimit, {
            global: true,
            max: app.environment.RATE_LIMIT_MAX,
            timeWindow: app.environment.RATE_LIMIT_WINDOW_MS,
            // Check before reading request bodies; use Fastify's proxy-aware IP, never an unverified token.
            hook: 'onRequest',
            keyGenerator: (request) => request.ip,
            allowList: (request) => request.method === 'OPTIONS',
            // Throw an HTTP error so the shared handler preserves the standard error envelope.
            errorResponseBuilder: () =>
                app.httpErrors.tooManyRequests('Request rate limit exceeded'),
        });
    },
    {
        name: PLUGIN_NAMES.RATE_LIMIT,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT, PLUGIN_NAMES.SENSIBLE],
    }
);
