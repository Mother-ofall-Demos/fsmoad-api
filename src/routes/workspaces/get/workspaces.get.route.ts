import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import { GetAllWorkspacesResponseSchema } from './workspaces.get.schema.ts';

const getAllWorkspacesRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get all workspaces for the authenticated application',
            description: 'Get all workspaces for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            response: {
                200: GetAllWorkspacesResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getAllWorkspacesHandler = request.diScope.resolve('getAllWorkspacesHandler');

            const result = await getAllWorkspacesHandler.execute({ applicationId });

            return reply.status(200).send(result);
        },
    });
};

export default getAllWorkspacesRoute;
