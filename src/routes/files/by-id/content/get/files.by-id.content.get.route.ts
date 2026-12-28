import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import {
    replyFileContent,
    selectFileContentRange,
} from '../../../../../api/shared/reply-file-content.ts';
import type { GetFileByIdContentCommand } from '../../../../../application/use-cases/files/get-file-by-id-content/get-file-by-id-content.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { FILE_CONTENT_RANGE_HEADER } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { FileContentRequestHeadersSchema } from '../../../file-content-request-headers.schema.ts';
import {
    FileDownloadResponseSchema,
    FileRangeErrorResponseSchema,
    PartialFileDownloadResponseSchema,
} from '../../../file-content-response.schema.ts';
import {
    GetFileContentPathParametersSchema,
    GetFileContentQueryParametersSchema,
} from './files.by-id.content.get.schema.ts';

const getFileByIdContentRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:fileId/content',
        prefixTrailingSlash: 'no-slash',
        exposeHeadRoute: false,
        schema: {
            action: 'Get file content by ID',
            description: 'Get the content of a file by its ID',
            tags: [OPENAPI_TAGS.FILES],
            headers: FileContentRequestHeadersSchema,
            params: GetFileContentPathParametersSchema,
            querystring: GetFileContentQueryParametersSchema,
            response: {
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

            const getFileByIdContentHandler = request.diScope.resolve('getFileByIdContentHandler');

            const command: GetFileByIdContentCommand = {
                applicationId,
                fileId: request.params.fileId,
                disposition: request.query.disposition,
                range: selectFileContentRange(
                    request.headers[FILE_CONTENT_RANGE_HEADER],
                    request.query.offset
                ),
            };

            const result = await getFileByIdContentHandler.execute(command);

            return replyFileContent(reply, result);
        },
    });
};

export default getFileByIdContentRoute;
