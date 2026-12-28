import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { suppressHeadBodyHook } from '../../../../../api/hooks/suppress-head-body.hook.ts';
import { toFileContentResponseHeaders } from '../../../../../api/shared/file-content-headers.ts';
import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { GetFileByIdContentHeadersCommand } from '../../../../../application/use-cases/files/get-file-by-id-content-headers/get-file-by-id-content-headers.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    HeadFileContentPathParametersSchema,
    HeadFileContentQueryParametersSchema,
    HeadFileContentResponseSchema,
} from './files.by-id.content.head.schema.ts';

const headFileByIdContentRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'HEAD',
        url: '/:fileId/content',
        prefixTrailingSlash: 'no-slash',
        config: { swagger: { exposeHeadRoute: true } },
        schema: {
            action: 'Get file content headers by ID',
            description: 'Get file content headers by ID without reading the file content',
            tags: [OPENAPI_TAGS.FILES],
            params: HeadFileContentPathParametersSchema,
            querystring: HeadFileContentQueryParametersSchema,
            response: {
                200: HeadFileContentResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        onSend: suppressHeadBodyHook,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const getFileByIdContentHeadersHandler = request.diScope.resolve(
                'getFileByIdContentHeadersHandler'
            );
            const command: GetFileByIdContentHeadersCommand = {
                applicationId,
                fileId: request.params.fileId,
                disposition: request.query.disposition,
            };
            const result = await getFileByIdContentHeadersHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (headers) => {
                    reply
                        .headers(toFileContentResponseHeaders(headers))
                        .header('Accept-Ranges', 'bytes');
                    return null;
                },
            });
        },
    });
};

export default headFileByIdContentRoute;
