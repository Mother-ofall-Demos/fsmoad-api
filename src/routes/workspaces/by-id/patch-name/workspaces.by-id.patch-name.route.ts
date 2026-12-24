import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { UpdateWorkspaceNameCommand } from '../../../../application/use-cases/workspaces/update-workspace-name/update-workspace-name.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    UpdateWorkspaceNamePathParametersSchema,
    UpdateWorkspaceNameRequestBodySchema,
    UpdateWorkspaceNameRequestQuerySchema,
    UpdateWorkspaceNameResponseSchema,
} from './workspaces.by-id.patch-name.schema.ts';

const updateWorkspaceNameRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:workspaceId/name',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Update a workspace name',
            description: 'Update a workspace name for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            params: UpdateWorkspaceNamePathParametersSchema,
            body: UpdateWorkspaceNameRequestBodySchema,
            querystring: UpdateWorkspaceNameRequestQuerySchema,
            response: {
                200: UpdateWorkspaceNameResponseSchema,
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

            const updateWorkspaceNameHandler = request.diScope.resolve(
                'updateWorkspaceNameHandler'
            );

            const command: UpdateWorkspaceNameCommand = {
                applicationId,
                workspaceId: request.params.workspaceId,
                name: request.body.name,
                autoConfigure: request.query.autoConfigure,
            };

            const result = await updateWorkspaceNameHandler.execute(command);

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
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default updateWorkspaceNameRoute;
