import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { UpdateWorkspaceSlugCommand } from '../../../../application/use-cases/workspaces/update-workspace-slug/update-workspace-slug.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    UpdateWorkspaceSlugPathParametersSchema,
    UpdateWorkspaceSlugRequestBodySchema,
    UpdateWorkspaceSlugRequestQuerySchema,
    UpdateWorkspaceSlugResponseSchema,
} from './workspaces.by-id.patch-slug.schema.ts';

const updateWorkspaceSlugRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:workspaceId/slug',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Update a workspace slug',
            description: 'Update a workspace slug for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            params: UpdateWorkspaceSlugPathParametersSchema,
            body: UpdateWorkspaceSlugRequestBodySchema,
            querystring: UpdateWorkspaceSlugRequestQuerySchema,
            response: {
                200: UpdateWorkspaceSlugResponseSchema,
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

            const updateWorkspaceSlugHandler = request.diScope.resolve(
                'updateWorkspaceSlugHandler'
            );

            const command: UpdateWorkspaceSlugCommand = {
                applicationId,
                workspaceId: request.params.workspaceId,
                slug: request.body.slug,
                autoConfigure: request.query.autoConfigure,
            };

            const result = await updateWorkspaceSlugHandler.execute(command);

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

export default updateWorkspaceSlugRoute;
