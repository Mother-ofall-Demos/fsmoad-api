import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import {
    replyFileContent,
    selectFileContentRange,
} from '../../../../../api/shared/reply-file-content.ts';
import type { GetFileContentByWorkspaceSlugCommand } from '../../../../../application/use-cases/files/get-file-content-by-workspace-slug/get-file-content-by-workspace-slug.command.ts';
import { API_V1 } from '../../../../../domain/constants/api.constants.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { FILE_CONTENT_ROUTES } from '../../../../../domain/constants/file.constants.ts';
import { FILE_CONTENT_RANGE_HEADER } from '../../../../../domain/constants/storage-engine/file-content.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { FileContentRequestHeadersSchema } from '../../../file-content-request-headers.schema.ts';
import {
    FileDownloadResponseSchema,
    FileRangeErrorResponseSchema,
    PartialFileDownloadResponseSchema,
} from '../../../file-content-response.schema.ts';
import {
    GetFileContentByWorkspaceSlugParametersSchema,
    GetFileContentByWorkspaceSlugQueryParametersSchema,
} from './files.workspace.slug.get.schema.ts';

const getFileContentByWorkspaceSlugRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: FILE_CONTENT_ROUTES[API_V1].workspace,
        prefixTrailingSlash: 'no-slash',
        exposeHeadRoute: false,
        schema: {
            action: 'Get file content by workspace slug and filename',
            description:
                'Get file content by filename across workspace namespaces. Returns a conflict if several files match.',
            tags: [OPENAPI_TAGS.FILES],
            headers: FileContentRequestHeadersSchema,
            params: GetFileContentByWorkspaceSlugParametersSchema,
            querystring: GetFileContentByWorkspaceSlugQueryParametersSchema,
            response: {
                // OpenAPI generation tracks response objects by identity.
                200: { ...FileDownloadResponseSchema },
                206: { ...PartialFileDownloadResponseSchema },
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                416: { ...FileRangeErrorResponseSchema },
                500: apiErrorSchema,
                507: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getFileContentByWorkspaceSlugHandler = request.diScope.resolve(
                'getFileContentByWorkspaceSlugHandler'
            );

            const command: GetFileContentByWorkspaceSlugCommand = {
                applicationId,
                workspaceSlug: request.params.workspaceSlug,
                fileName: `${request.params.fileName}.${request.params.extension}`,
                disposition: request.query.disposition,
                range: selectFileContentRange(
                    request.headers[FILE_CONTENT_RANGE_HEADER],
                    request.query.offset
                ),
            };

            const result = await getFileContentByWorkspaceSlugHandler.execute(command);

            return replyFileContent(reply, result);
        },
    });
};

export default getFileContentByWorkspaceSlugRoute;
