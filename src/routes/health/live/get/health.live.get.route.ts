import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { HEALTH_STATUS } from '../../../../domain/types/health/status.type.ts';
import { GetLiveHealthResponseSchema } from './health.live.get.schema.ts';

const getLiveHealthRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/live',
        config: {
            waitForAudit: false,
            rateLimit: false,
            pressureHandler: () => {
                // Allow the liveness response while the process is overloaded.
            },
        },
        schema: {
            action: 'Check API and dependency liveness',
            description:
                'Check API liveness, object and staging storage, and database availability. ' +
                'All dependencies passing is healthy; partial failure is degraded; ' +
                'all dependencies failing is unhealthy.',
            tags: [OPENAPI_TAGS.HEALTH],
            response: {
                200: GetLiveHealthResponseSchema,
                503: GetLiveHealthResponseSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const healthService = await request.diScope.resolve('liveHealthService');

            const health = await healthService.getStatus();

            return reply
                .code(health.status === HEALTH_STATUS.UNHEALTHY ? 503 : 200)
                .header('Cache-Control', 'no-store')
                .send(health);
        },
    });
};

export default getLiveHealthRoute;
