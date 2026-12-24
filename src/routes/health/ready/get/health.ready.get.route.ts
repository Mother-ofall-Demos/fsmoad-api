import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { HEALTH_STATUS } from '../../../../domain/types/health/status.type.ts';
import { GetReadyHealthResponseSchema } from './health.ready.get.schema.ts';

const getReadyHealthRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/ready',
        config: {
            waitForAudit: false,
            rateLimit: false,
            pressureHandler: () => {
                // The handler reports overload using the documented component health response.
            },
        },
        schema: {
            action: 'Check API readiness to accept requests',
            description:
                'Return 200 only when all dependencies are healthy and the process is accepting work. ' +
                'Dependency failures or process overload return 503. ' +
                'Overload degrades the API component and includes Retry-After.',
            tags: [OPENAPI_TAGS.HEALTH],
            response: {
                200: GetReadyHealthResponseSchema,
                503: GetReadyHealthResponseSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const healthService = request.diScope.resolve('readyHealthService');
            const health = await healthService.getStatus(() => fastify.isUnderPressure());

            if (health.components.api.status === HEALTH_STATUS.DEGRADED) {
                reply.header('Retry-After', fastify.environment.UNDER_PRESSURE_RETRY_AFTER);
            }

            return reply
                .code(health.status === HEALTH_STATUS.HEALTHY ? 200 : 503)
                .header('Cache-Control', 'no-store')
                .send(health);
        },
    });
};

export default getReadyHealthRoute;
