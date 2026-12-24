import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { UpdateWorkspaceByIdCommand } from '../../../../application/use-cases/workspaces/update-workspace-by-id/update-workspace-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    UpdateWorkspaceByIdPathParametersSchema,
    UpdateWorkspaceByIdRequestBodySchema,
    UpdateWorkspaceByIdResponseSchema,
} from './workspaces.by-id.put.schema.ts';

const updateWorkspaceByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PUT',
        url: '/:workspaceId',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Replace workspace details',
            description: 'Replace workspace details for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            params: UpdateWorkspaceByIdPathParametersSchema,
            body: UpdateWorkspaceByIdRequestBodySchema,
            response: {
                200: UpdateWorkspaceByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                413: apiErrorSchema,
                415: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const updateWorkspaceByIdHandler = request.diScope.resolve(
                'updateWorkspaceByIdHandler'
            );

            const command: UpdateWorkspaceByIdCommand = {
                ...request.body,
                applicationId,
                workspaceId: request.params.workspaceId,
            };

            const result = await updateWorkspaceByIdHandler.execute(command);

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
                    workspace_name_already_exists: {
                        body: { error: true, message: 'Workspace name already exists' },
                        statusCode: 409,
                    },
                    workspace_slug_already_exists: {
                        body: { error: true, message: 'Workspace slug already exists' },
                        statusCode: 409,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default updateWorkspaceByIdRoute;
