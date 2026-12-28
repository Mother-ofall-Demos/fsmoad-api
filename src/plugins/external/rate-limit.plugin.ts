import rateLimit from '@fastify/rate-limit';
import type { FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { OPENAPI_TAGS } from '../../api/shared/openapi-tags.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

function budget(request: FastifyRequest) {
    if (request.routeOptions.config?.tokenAuthentication === 'admin') return 'admin';
    if (request.routeOptions.schema?.tags?.includes(OPENAPI_TAGS.HEALTH)) return 'health';
    return 'public';
}

export default fp(
    async function rateLimitPlugin(app) {
        await app.register(rateLimit, {
            global: false,
            max: (request) =>
                ({
                    public: app.environment.RATE_LIMIT_MAX,
                    admin: app.environment.ADMIN_RATE_LIMIT_MAX,
                    health: app.environment.HEALTH_RATE_LIMIT_MAX,
                })[budget(request)],
            timeWindow: app.environment.RATE_LIMIT_WINDOW_MS,
            // Check before reading request bodies; use Fastify's proxy-aware IP, never an unverified token.
            hook: 'onRequest',
            keyGenerator: (request) => `${budget(request)}:${request.ip}`,
            allowList: (request) => request.method === 'OPTIONS',
            // Throw an HTTP error so the shared handler preserves the standard error envelope.
            errorResponseBuilder: () =>
                app.httpErrors.tooManyRequests('Request rate limit exceeded'),
        });
        // An inherited hook runs before private authentication and also covers unmatched routes.
        app.addHook('onRequest', app.rateLimit());
    },
    {
        name: PLUGIN_NAMES.RATE_LIMIT,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT, PLUGIN_NAMES.SENSIBLE],
    }
);
