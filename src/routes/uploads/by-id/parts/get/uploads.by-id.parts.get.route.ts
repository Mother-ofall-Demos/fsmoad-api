import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { toFileContentResponseHeaders } from '../../../../../api/shared/file-content-headers.ts';
import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { GetUploadPartContentCommand } from '../../../../../application/use-cases/uploads/get-upload-part-content/get-upload-part-content.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import { FileContentResponseSchema } from '../../../../files/file-content-response.schema.ts';
import { GetUploadPartContentPathParametersSchema } from './uploads.by-id.parts.get.schema.ts';

const getUploadPartContentRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:uploadId/parts/:partIdentifier',
        prefixTrailingSlash: 'no-slash',
        exposeHeadRoute: false,
        schema: {
            action: 'Get the content of a completed upload session part',
            description:
                'Get the bytes of a completed upload session part, identified by UUID or positive integer part sign, from the final file.',
            tags: [OPENAPI_TAGS.UPLOADS],
            params: GetUploadPartContentPathParametersSchema,
            response: {
                200: { ...FileContentResponseSchema },
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                416: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const getUploadPartContentHandler = request.diScope.resolve(
                'getUploadPartContentHandler'
            );

            const command: GetUploadPartContentCommand = {
                applicationId,
                uploadSessionId: request.params.uploadId,
                ...(typeof request.params.partIdentifier === 'number'
                    ? { partNumber: request.params.partIdentifier }
                    : { partId: request.params.partIdentifier }),
            };

            const result = await getUploadPartContentHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    file_not_found: {
                        body: { error: true, message: 'File not found' },
                        statusCode: 404,
                    },
                    upload_session_not_found: {
                        body: { error: true, message: 'Upload session not found' },
                        statusCode: 404,
                    },
                    upload_session_part_not_found: {
                        body: { error: true, message: 'Upload part not found' },
                        statusCode: 404,
                    },
                    upload_session_not_completed: {
                        body: { error: true, message: 'Upload session is not completed' },
                        statusCode: 409,
                    },
                    file_chunk_conflict: {
                        body: {
                            error: true,
                            message: 'Upload part content conflicts with its byte range',
                        },
                        statusCode: 409,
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

export default getUploadPartContentRoute;
