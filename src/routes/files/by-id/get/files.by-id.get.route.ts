import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { GetFileByIdCommand } from '../../../../application/use-cases/files/get-file-by-id/get-file-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    GetFileByIdPathParametersSchema,
    GetFileByIdResponseSchema,
} from './files.by-id.get.schema.ts';

const getFileByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:fileId',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Get file metadata by ID',
            description: 'Get file metadata by ID for the authenticated application',
            tags: [OPENAPI_TAGS.FILES],
            params: GetFileByIdPathParametersSchema,
            response: {
                200: GetFileByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getFileByIdHandler = request.diScope.resolve('getFileByIdHandler');

            const command: GetFileByIdCommand = {
                applicationId,
                fileId: request.params.fileId,
            };

            const result = await getFileByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (file) => file,
            });
        },
    });
};

export default getFileByIdRoute;
