import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { UpdateFileWorkspaceCommand } from '../../../../../application/use-cases/files/update-file-workspace/update-file-workspace.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    UpdateFileWorkspacePathParametersSchema,
    UpdateFileWorkspaceRequestBodySchema,
    UpdateFileWorkspaceResponseNothingToUpdateSchema,
    UpdateFileWorkspaceResponseSchema,
} from './files.by-id.workspace.patch.schema.ts';

const updateFileWorkspaceRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:fileId/workspace',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Move a file to another workspace',
            description: 'Modify the workspace that a file belongs to',
            tags: [OPENAPI_TAGS.FILES],
            params: UpdateFileWorkspacePathParametersSchema,
            body: UpdateFileWorkspaceRequestBodySchema,
            response: {
                200: UpdateFileWorkspaceResponseSchema,
                304: UpdateFileWorkspaceResponseNothingToUpdateSchema,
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

            const updateFileWorkspaceHandler = request.diScope.resolve(
                'updateFileWorkspaceHandler'
            );

            const command: UpdateFileWorkspaceCommand = {
                applicationId,
                fileId: request.params.fileId,
                newWorkspaceId: request.body.newWorkspace,
                currentWorkspaceId: request.body.currentWorkspace,
            };

            const result = await updateFileWorkspaceHandler.execute(command);

            return replyFromResult({
                result,
                reply,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                    workspace_not_found: {
                        body: { error: true, message: 'Workspace not found' },
                        statusCode: 404,
                    },
                    file_name_already_exists: {
                        body: { error: true, message: 'File name already exists' },
                        statusCode: 409,
                    },
                },
                mapSuccess: (data) => {
                    if (typeof data === 'string' && data === 'nothing_to_update') {
                        reply.status(304);
                        return {
                            type: 'nothing_to_update',
                            message: 'Nothing to update',
                        };
                    }

                    // return the data directly (updated file)
                    return data;
                },
            });
        },
    });
};

export default updateFileWorkspaceRoute;
