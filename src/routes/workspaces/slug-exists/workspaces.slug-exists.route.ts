import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../api/shared/respond.ts';
import type { GetWorkspaceSlugExistsCommand } from '../../../application/use-cases/workspaces/get-workspace-slug-exists/get-workspace-slug-exists.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    GetWorkspaceSlugExistsRequestQuerySchema,
    GetWorkspaceSlugExistsResponseSchema,
} from './workspaces.slug-exists.schema.ts';

const getWorkspaceSlugExistsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/slug/exists',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Check whether a workspace slug exists',
            description: 'Check whether a workspace slug exists for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            querystring: GetWorkspaceSlugExistsRequestQuerySchema,
            response: {
                200: GetWorkspaceSlugExistsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getWorkspaceSlugExistsHandler = request.diScope.resolve(
                'getWorkspaceSlugExistsHandler'
            );

            const command: GetWorkspaceSlugExistsCommand = {
                applicationId,
                slug: request.query.slug,
            };

            const result = await getWorkspaceSlugExistsHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default getWorkspaceSlugExistsRoute;
