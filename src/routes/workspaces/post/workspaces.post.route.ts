import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../api/shared/respond.ts';
import type { CreateWorkspaceCommand } from '../../../application/use-cases/workspaces/create-workspace/create-workspace.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    CreateWorkspaceRequestBodySchema,
    CreateWorkspaceRequestQuerySchema,
    CreateWorkspaceResponseSchema,
} from './workspaces.post.schema.ts';

const createWorkspaceRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'POST',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Create a workspace',
            description: 'Create a workspace for the authenticated application',
            tags: [OPENAPI_TAGS.WORKSPACES],
            body: CreateWorkspaceRequestBodySchema,
            querystring: CreateWorkspaceRequestQuerySchema,
            response: {
                200: CreateWorkspaceResponseSchema,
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

            const createWorkspaceHandler = request.diScope.resolve('createWorkspaceHandler');

            const command: CreateWorkspaceCommand = {
                workspaceData: { applicationId, ...request.body },
                settings: {
                    autoGenerateName: request.query.autoGenerateName,
                    autoGenerateSlug: request.query.autoGenerateSlug,
                },
            };

            const result = await createWorkspaceHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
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
                    workspace_generated_value_invalid: {
                        body: {
                            error: true,
                            message: 'Title cannot generate a valid workspace name or slug',
                        },
                        statusCode: 400,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default createWorkspaceRoute;
