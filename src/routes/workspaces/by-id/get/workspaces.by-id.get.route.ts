import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    GetWorkspaceByIdPathParametersSchema,
    GetWorkspaceByIdResponseSchema,
} from './workspaces.by-id.get.schema.ts';

const getWorkspaceByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:workspaceId',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get a workspace by ID',
            description: 'Get a workspace by ID for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            params: GetWorkspaceByIdPathParametersSchema,
            response: {
                200: GetWorkspaceByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const handler = request.diScope.resolve('getWorkspaceByIdHandler');
            const result = await handler.execute({
                applicationId,
                workspaceId: request.params.workspaceId,
            });
            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                    workspace_not_found: {
                        body: { error: true, message: 'Workspace not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default getWorkspaceByIdRoute;
