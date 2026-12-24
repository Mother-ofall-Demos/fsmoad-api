import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { CompleteUploadSessionCommand } from '../../../../../application/use-cases/uploads/complete-upload-session/complete-upload-session.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    CompleteUploadSessionPathParametersSchema,
    CompleteUploadSessionResponseSchema,
} from './uploads.by-id.complete.post.schema.ts';

const completeUploadSessionRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'POST',
        url: '/:uploadId/complete',
        schema: {
            action: 'Complete an upload session and publish the file',
            description: 'Complete an upload session and publish the resulting file',
            tags: [OPENAPI_TAGS.UPLOADS],
            params: CompleteUploadSessionPathParametersSchema,
            response: {
                200: CompleteUploadSessionResponseSchema,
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

            const completeUploadSessionHandler = request.diScope.resolve(
                'completeUploadSessionHandler'
            );

            const command: CompleteUploadSessionCommand = {
                applicationId,
                uploadId: request.params.uploadId,
            };

            const result = await completeUploadSessionHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    upload_session_not_found: {
                        body: { error: true, message: 'Upload session not found' },
                        statusCode: 404,
                    },
                    upload_parts_incomplete: {
                        body: { error: true, message: 'Upload parts are incomplete' },
                        statusCode: 409,
                    },
                    upload_cannot_be_completed: {
                        body: { error: true, message: 'Upload session cannot be completed' },
                        statusCode: 409,
                    },
                },
                mapSuccess: (file) => file,
            });
        },
    });
};

export default completeUploadSessionRoute;
