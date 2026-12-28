import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { DeleteWorkspaceByIdCommand } from '../../../../application/use-cases/workspaces/delete-workspace-by-id/delete-workspace-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    DeleteWorkspaceByIdBodyRequestSchema,
    DeleteWorkspaceByIdNoContentResponse,
    DeleteWorkspaceByIdPathParametersSchema,
} from './workspaces.by-id.delete.schema.ts';

const deleteWorkspaceByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'DELETE',
        url: '/:workspaceId',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Delete a workspace',
            description:
                'Delete a workspace for the authenticated application. Any upload session referencing the workspace, including completed or aborted sessions, blocks deletion with HTTP 409.',
            tags: [OPENAPI_TAGS.WORKSPACES],
            params: DeleteWorkspaceByIdPathParametersSchema,
            body: DeleteWorkspaceByIdBodyRequestSchema,
            response: {
                204: DeleteWorkspaceByIdNoContentResponse,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const deleteWorkspaceByIdHandler = request.diScope.resolve(
                'deleteWorkspaceByIdHandler'
            );

            const command: DeleteWorkspaceByIdCommand = {
                applicationId,
                workspaceId: request.params.workspaceId,
                force: request.body.force,
                moveFilesTo: request.body.moveFilesTo ?? null,
                autoConfigureConflictedFilenames: request.body.autoConfigureConflictedFilenames,
            };

            const result = await deleteWorkspaceByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    invalid_workspace_move_destination: {
                        body: {
                            error: true,
                            message: 'A different destination workspace is required',
                        },
                        statusCode: 400,
                    },
                    workspace_not_found: {
                        body: { error: true, message: 'Workspace not found' },
                        statusCode: 404,
                    },
                    workspace_has_upload_sessions: {
                        body: { error: true, message: 'Workspace has upload sessions' },
                        statusCode: 409,
                    },
                    file_name_already_exists: {
                        body: { error: true, message: 'File name already exists' },
                        statusCode: 409,
                    },
                },
                successStatusCode: 204,
                mapSuccess: (value) => value,
            });
        },
    });
};

export default deleteWorkspaceByIdRoute;
