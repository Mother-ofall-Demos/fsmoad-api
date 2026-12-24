import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { toFileContentResponseHeaders } from '../../../../../api/shared/file-content-headers.ts';
import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { FILE_CONTENT_RANGE_HEADER } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { FileContentQueryParametersSchema } from '../../../by-id/content/files.by-id.content.schema.ts';
import { FileContentRequestHeadersSchema } from '../../../file-content-request-headers.schema.ts';
import { FileContentResponseSchema } from '../../../file-content-response.schema.ts';
import { GetFileContentByWorkspaceIdParametersSchema } from './files.workspace.by-id.get.schema.ts';

const getFileContentByWorkspaceIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:workspaceId/:fileId',
        prefixTrailingSlash: 'no-slash',
        exposeHeadRoute: false,
        schema: {
            action: 'Get file content by workspace ID and file ID',
            description: 'Get the content of a file by its workspace ID and file ID',
            tags: [OPENAPI_TAGS.FILES],
            headers: FileContentRequestHeadersSchema,
            params: GetFileContentByWorkspaceIdParametersSchema,
            querystring: FileContentQueryParametersSchema,
            response: {
                // OpenAPI generation tracks response objects by identity.
                200: { ...FileContentResponseSchema },
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                416: apiErrorSchema,
                500: apiErrorSchema,
                507: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const { workspaceId, fileId } = request.params;
            const { disposition } = request.query;
            const result = await request.diScope.cradle.getFileByIdContentHandler.execute({
                applicationId,
                workspaceId,
                fileId,
                disposition,
                range:
                    request.query.offset === undefined
                        ? request.headers[FILE_CONTENT_RANGE_HEADER]
                        : { initialByte: request.query.offset },
            });

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    file_content_byte_range_invalid: {
                        body: {
                            error: true,
                            message:
                                'The requested byte range is invalid or extends beyond the file content.',
                        },
                        statusCode: 416,
                    },
                    file_content_byte_range_required: {
                        body: {
                            error: true,
                            message: 'A byte range is required for files larger than 5 MiB.',
                        },
                        statusCode: 416,
                    },
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                    insufficient_file_bytes: {
                        body: { error: true, message: 'Insufficient file bytes' },
                        statusCode: 507,
                    },
                },
                mapSuccess: ({ fileBuffer, headers }) => {
                    reply.headers(toFileContentResponseHeaders(headers));
                    return fileBuffer;
                },
            });
        },
    });
};

export default getFileContentByWorkspaceIdRoute;
