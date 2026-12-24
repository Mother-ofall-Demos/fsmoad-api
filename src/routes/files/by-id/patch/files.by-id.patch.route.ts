import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { FileNameConflictQuerySchema } from '../../../../api/schemas/file-name-conflict.schema.ts';
import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { UpdateFileByIdCommand } from '../../../../application/use-cases/files/update-file-by-id/update-file-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    UpdateFileByIdPathParametersSchema,
    UpdateFileByIdRequestBodySchema,
    UpdateFileByIdResponseSchema,
} from './files.by-id.patch.schema.ts';

const updateFileByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:fileId',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Update file details',
            description: 'Update file details for the authenticated application',
            tags: [OPENAPI_TAGS.FILES],
            params: UpdateFileByIdPathParametersSchema,
            querystring: FileNameConflictQuerySchema,
            body: UpdateFileByIdRequestBodySchema,
            response: {
                200: UpdateFileByIdResponseSchema,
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
            const updateFileByIdHandler = request.diScope.resolve('updateFileByIdHandler');
            const command: UpdateFileByIdCommand = {
                ...request.body,
                applicationId,
                fileId: request.params.fileId,
                autoConfigName: request.query.autoConfigName,
            };
            const result = await updateFileByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                    file_name_already_exists: {
                        body: { error: true, message: 'File name already exists' },
                        statusCode: 409,
                    },
                },
                mapSuccess: (file) => file,
            });
        },
    });
};

export default updateFileByIdRoute;
