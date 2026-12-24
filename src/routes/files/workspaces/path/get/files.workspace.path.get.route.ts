import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { toFileContentResponseHeaders } from '../../../../../api/shared/file-content-headers.ts';
import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { GetFileContentByWorkspacePathCommand } from '../../../../../application/use-cases/files/get-file-content-by-workspace-path/get-file-content-by-workspace-path.command.ts';
import { API_V1 } from '../../../../../domain/constants/api.constants.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { FILE_CONTENT_ROUTES } from '../../../../../domain/constants/file.constants.ts';
import { FILE_CONTENT_RANGE_HEADER } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { FileContentRequestHeadersSchema } from '../../../file-content-request-headers.schema.ts';
import { FileContentResponseSchema } from '../../../file-content-response.schema.ts';
import {
    GetFileContentByWorkspacePathParametersSchema,
    GetFileContentByWorkspacePathQueryParametersSchema,
} from './files.workspace.path.get.schema.ts';

const getFileContentByWorkspacePathRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: FILE_CONTENT_ROUTES[API_V1].full,
        prefixTrailingSlash: 'no-slash',
        exposeHeadRoute: false,
        schema: {
            action: 'Get file content by workspace path',
            description: 'Get the content of a file by its workspace path',
            tags: [OPENAPI_TAGS.FILES],
            headers: FileContentRequestHeadersSchema,
            params: GetFileContentByWorkspacePathParametersSchema,
            querystring: GetFileContentByWorkspacePathQueryParametersSchema,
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

            const getFileContentByWorkspacePathHandler = request.diScope.resolve(
                'getFileContentByWorkspacePathHandler'
            );

            const command: GetFileContentByWorkspacePathCommand = {
                applicationId,
                workspaceSlug: request.params.workspaceSlug,
                namespace: request.params.namespace,
                fileName: `${request.params.fileName}.${request.params.extension}`,
                disposition: request.query.disposition,
                range:
                    request.query.offset === undefined
                        ? request.headers[FILE_CONTENT_RANGE_HEADER]
                        : { initialByte: request.query.offset },
            };

            const result = await getFileContentByWorkspacePathHandler.execute(command);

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
                    workspace_not_found: {
                        body: { error: true, message: 'Workspace not found' },
                        statusCode: 404,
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

export default getFileContentByWorkspacePathRoute;
