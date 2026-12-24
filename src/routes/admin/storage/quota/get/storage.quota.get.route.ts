import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { AdminActionGetQuotaStorageCommand } from '../../../../../application/use-cases/storage/admin-action-get-quota-storage/admin-action-get-quota-storage.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { GetQuotaStorageResponseSchema } from './storage.quota.get.schema.ts';

const getQuotaStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/quota',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get total assigned storage quota across all applications',
            description:
                'Get total assigned quota bytes across all application statuses. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.SYSTEM, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetQuotaStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetQuotaStorageHandler = request.diScope.resolve(
                'adminActionGetQuotaStorageHandler'
            );

            const command: AdminActionGetQuotaStorageCommand = {};

            const result = await adminActionGetQuotaStorageHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getQuotaStorageRoute;
