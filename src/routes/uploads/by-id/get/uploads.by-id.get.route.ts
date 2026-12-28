import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { GetUploadSessionMetadataCommand } from '../../../../application/use-cases/uploads/get-upload-session-metadata/get-upload-session-metadata.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    GetUploadSessionMetadataPathParametersSchema,
    GetUploadSessionMetadataQuerySchema,
    GetUploadSessionMetadataResponseSchema,
} from './uploads.by-id.get.schema.ts';

const getUploadMetadataByIdSessionRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:uploadId',
        prefixTrailingSlash: 'no-slash',
        exposeHeadRoute: false,
        schema: {
            action: 'Get upload session metadata by ID',
            description: 'Get upload session metadata by ID',
            tags: [OPENAPI_TAGS.UPLOADS],
            params: GetUploadSessionMetadataPathParametersSchema,
            querystring: GetUploadSessionMetadataQuerySchema,
            response: {
                200: GetUploadSessionMetadataResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getUploadSessionMetadataHandler = request.diScope.resolve(
                'getUploadSessionMetadataHandler'
            );

            const command: GetUploadSessionMetadataCommand = {
                applicationId,
                uploadId: request.params.uploadId,
                page: request.query.page,
            };

            const result = await getUploadSessionMetadataHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    upload_session_not_found: {
                        body: { error: true, message: 'Upload session not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (data) => data,
            });
        },
    });
};

export default getUploadMetadataByIdSessionRoute;
