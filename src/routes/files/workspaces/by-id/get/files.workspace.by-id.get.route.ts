import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import {
    replyFileContent,
    selectFileContentRange,
} from '../../../../../api/shared/reply-file-content.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { FILE_CONTENT_RANGE_HEADER } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { FileContentQueryParametersSchema } from '../../../by-id/content/files.by-id.content.schema.ts';
import { FileContentRequestHeadersSchema } from '../../../file-content-request-headers.schema.ts';
import {
    FileDownloadResponseSchema,
    FileRangeErrorResponseSchema,
    PartialFileDownloadResponseSchema,
} from '../../../file-content-response.schema.ts';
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
                200: { ...FileDownloadResponseSchema },
                206: { ...PartialFileDownloadResponseSchema },
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                416: { ...FileRangeErrorResponseSchema },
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
                range: selectFileContentRange(
                    request.headers[FILE_CONTENT_RANGE_HEADER],
                    request.query.offset
                ),
            });

            return replyFileContent(reply, result);
        },
    });
};

export default getFileContentByWorkspaceIdRoute;
