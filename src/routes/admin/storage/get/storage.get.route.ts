import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import type { AdminActionGetTotalStorageCommand } from '../../../../application/use-cases/storage/admin-action-get-total-storage/admin-action-get-total-storage.command.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import { GetFullSystemStorageResponseSchema } from './storage.get.schema.ts';

const getFullSystemStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get system storage information',
            description:
                'Get full system storage information. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.SYSTEM, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetFullSystemStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetTotalStorageHandler = request.diScope.resolve(
                'adminActionGetTotalStorageHandler'
            );

            const command: AdminActionGetTotalStorageCommand = {};

            const result = await adminActionGetTotalStorageHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getFullSystemStorageRoute;
