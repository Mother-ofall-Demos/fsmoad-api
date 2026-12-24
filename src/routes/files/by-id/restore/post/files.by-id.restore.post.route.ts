import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { RestoreSoftDeletedFileByIdCommand } from '../../../../../application/use-cases/files/restore-soft-deleted-file-by-id/restore-soft-deleted-file-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    RestoreSoftDeletedFileByIdPathParametersSchema,
    RestoreSoftDeletedFileByIdResponseBodySchema,
    RestoreSoftDeleteFileByIdNothingToRestoreResponseBodySchema,
} from './files.by-id.restore.post.schema.ts';

const restoreSoftDeletedFileByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'POST',
        url: '/:fileId/restore',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Restore a deleted file by ID',
            description: 'Restore a soft-deleted file by its ID.',
            tags: [OPENAPI_TAGS.FILES],
            params: RestoreSoftDeletedFileByIdPathParametersSchema,
            response: {
                200: RestoreSoftDeletedFileByIdResponseBodySchema,
                304: RestoreSoftDeleteFileByIdNothingToRestoreResponseBodySchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const restoreSoftDeletedFileByIdHandler = request.diScope.resolve(
                'restoreSoftDeletedFileByIdHandler'
            );

            const command: RestoreSoftDeletedFileByIdCommand = {
                applicationId,
                fileId: request.params.fileId,
            };

            const result = await restoreSoftDeletedFileByIdHandler.execute(command);

            return replyFromResult({
                result,
                reply,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (data) => {
                    if (typeof data === 'string' && data === 'nothing_to_restore') {
                        reply.status(304);
                        return {
                            type: 'nothing_to_restore',
                            message: 'Nothing to restore',
                        };
                    }

                    // return the data directly (restored file)
                    return data;
                },
            });
        },
    });
};

export default restoreSoftDeletedFileByIdRoute;
