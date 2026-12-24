import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { AdminActionGetReservedStorageCommand } from '../../../../../application/use-cases/storage/admin-action-get-reserved-storage/admin-action-get-reserved-storage.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { GetReservedStorageResponseSchema } from './storage.reserved.get.schema.ts';

const getReservedStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/reserved',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get total reserved storage across all applications',
            description:
                'Get total reserved bytes across all application statuses. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.SYSTEM, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetReservedStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetReservedStorageHandler = request.diScope.resolve(
                'adminActionGetReservedStorageHandler'
            );

            const command: AdminActionGetReservedStorageCommand = {};

            const result = await adminActionGetReservedStorageHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getReservedStorageRoute;
