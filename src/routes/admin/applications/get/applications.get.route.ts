import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import type { AdminActionGetAllApplicationsCommand } from '../../../../application/use-cases/applications/admin-action-get-all-applications/admin-action-get-all-applications.command.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    GetAllApplicationsRequestQuerySchema,
    GetAllApplicationsResponseSchema,
} from './applications.get.schema.ts';

const getAllApplicationsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get all applications',
            description: 'Get all applications. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            querystring: GetAllApplicationsRequestQuerySchema,
            response: {
                200: GetAllApplicationsResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetAllApplicationsHandler = request.diScope.resolve(
                'adminActionGetAllApplicationsHandler'
            );

            const command: AdminActionGetAllApplicationsCommand = {
                pagination: {
                    page: request.query.page,
                    limit: request.query.limit,
                    ...(request.query.order === undefined ? {} : { order: request.query.order }),
                },
                filters: {
                    ...(request.query.status === undefined ? {} : { status: request.query.status }),
                },
            };

            const result = await adminActionGetAllApplicationsHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getAllApplicationsRoute;
