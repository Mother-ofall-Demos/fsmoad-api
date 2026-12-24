import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { CancelUploadSessionCommand } from '../../../../application/use-cases/uploads/cancel-upload-session/cancel-upload-session.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    CancelUploadSessionNoContentResponse,
    CancelUploadSessionPathParametersSchema,
} from './uploads.by-id.delete.schema.ts';

const cancelUploadSessionRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'DELETE',
        url: '/:uploadId',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Cancel an upload session and remove its staging parts',
            description: 'Cancel an upload session and remove its staging parts',
            tags: [OPENAPI_TAGS.UPLOADS],
            params: CancelUploadSessionPathParametersSchema,
            response: {
                204: CancelUploadSessionNoContentResponse,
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

            const cancelUploadSessionHandler = request.diScope.resolve(
                'cancelUploadSessionHandler'
            );

            const command: CancelUploadSessionCommand = {
                applicationId,
                uploadSessionId: request.params.uploadId,
            };

            const result = await cancelUploadSessionHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    upload_session_not_found: {
                        body: { error: true, message: 'Upload session not found' },
                        statusCode: 404,
                    },
                    completed_session_could_not_be_cancelled: {
                        body: {
                            error: true,
                            message:
                                'Upload session cannot be cancelled after completion has started',
                        },
                        statusCode: 409,
                    },
                    upload_reservation_missing: {
                        body: {
                            error: true,
                            message: 'Upload reservation is missing from application accounting',
                        },
                        statusCode: 409,
                    },
                },
                successStatusCode: 204,
                mapSuccess: () => null,
            });
        },
    });
};

export default cancelUploadSessionRoute;
