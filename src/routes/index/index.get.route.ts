import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../api/shared/openapi-tags.ts';
import { GetIndexResponseSchema } from './index.get.schema.ts';

const indexRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get API status',
            description: 'API Index route',
            tags: [OPENAPI_TAGS.SYSTEM],
            response: {
                200: GetIndexResponseSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (_, reply) => {
            return reply.status(200).send({
                message: 'FSMOAD Api (Files API) is up and running!',
            });
        },
    });
};

export default indexRoute;
