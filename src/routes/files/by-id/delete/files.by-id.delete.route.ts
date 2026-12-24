import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { DeleteFileByIdCommand } from '../../../../application/use-cases/files/delete-file-by-id/delete-file-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    DeleteFileByIdNoContentResponse,
    DeleteFileByIdPathParametersSchema,
} from './files.by-id.delete.schema.ts';

const deleteFileByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'DELETE',
        url: '/:fileId',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Mark a file as deleted',
            description: 'Mark a file as deleted for the authenticated application',
            tags: [OPENAPI_TAGS.FILES],
            params: DeleteFileByIdPathParametersSchema,
            response: {
                204: DeleteFileByIdNoContentResponse,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const deleteFileByIdHandler = request.diScope.resolve('deleteFileByIdHandler');
            const command: DeleteFileByIdCommand = {
                applicationId,
                fileId: request.params.fileId,
            };
            const result = await deleteFileByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                },
                successStatusCode: 204,
                mapSuccess: (value) => value,
            });
        },
    });
};

export default deleteFileByIdRoute;
