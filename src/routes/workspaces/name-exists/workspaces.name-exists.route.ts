import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../api/shared/respond.ts';
import type { GetWorkspaceNameExistsCommand } from '../../../application/use-cases/workspaces/get-workspace-name-exists/get-workspace-name-exists.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    GetWorkspaceNameExistsRequestQuerySchema,
    GetWorkspaceNameExistsResponseSchema,
} from './workspaces.name-exists.schema.ts';

const getWorkspaceNameExistsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/name/exists',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Check whether a workspace name exists',
            description: 'Check whether a workspace name exists for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            querystring: GetWorkspaceNameExistsRequestQuerySchema,
            response: {
                200: GetWorkspaceNameExistsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getWorkspaceNameExistsHandler = request.diScope.resolve(
                'getWorkspaceNameExistsHandler'
            );

            const command: GetWorkspaceNameExistsCommand = {
                applicationId,
                name: request.query.name,
            };

            const result = await getWorkspaceNameExistsHandler.execute(command);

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

export default getWorkspaceNameExistsRoute;
