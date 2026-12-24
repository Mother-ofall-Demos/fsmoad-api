import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { AdminActionGetUsedStorageCommand } from '../../../../../application/use-cases/storage/admin-action-get-used-storage/admin-action-get-used-storage.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { GetUsedStorageResponseSchema } from './storage.used.get.schema.ts';

const getUsedStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/used',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get total used storage across all applications',
            description:
                'Get total used bytes across all application statuses, excluding reserved bytes. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.SYSTEM, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetUsedStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const handler = request.diScope.resolve('adminActionGetUsedStorageHandler');

            const command: AdminActionGetUsedStorageCommand = {};

            const result = await handler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getUsedStorageRoute;
