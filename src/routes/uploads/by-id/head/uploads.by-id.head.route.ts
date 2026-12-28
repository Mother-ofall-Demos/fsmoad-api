import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { suppressHeadBodyHook } from '../../../../api/hooks/suppress-head-body.hook.ts';
import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { GetUploadCommittedOffsetCommand } from '../../../../application/use-cases/uploads/get-upload-committed-offset/get-upload-committed-offset.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { UPLOAD_COMMITTED_OFFSET_HEADERS } from '../../../../domain/constants/upload-session.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    HeadUploadCommittedOffsetPathParametersSchema,
    HeadUploadCommittedOffsetResponseSchema,
} from './uploads.by-id.head.schema.ts';

const headUploadCommittedOffsetRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'HEAD',
        url: '/:uploadId',
        prefixTrailingSlash: 'no-slash',
        config: { swagger: { exposeHeadRoute: true } },
        schema: {
            action: 'Get the upload resume offset and progress',
            description:
                'Get the next part start for PATCH, total committed bytes and declared upload length.',
            tags: [OPENAPI_TAGS.UPLOADS],
            params: HeadUploadCommittedOffsetPathParametersSchema,
            response: {
                200: HeadUploadCommittedOffsetResponseSchema,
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

            const getUploadCommittedOffsetHandler = request.diScope.resolve(
                'getUploadCommittedOffsetHandler'
            );

            const command: GetUploadCommittedOffsetCommand = {
                applicationId,
                uploadId: request.params.uploadId,
            };

            const result = await getUploadCommittedOffsetHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    upload_session_not_found: {
                        body: { error: true, message: 'Upload session not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: ({ uploadOffset, uploadCommittedBytes, uploadLength }) => {
                    reply.headers({
                        [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_COMMITTED_OFFSET]:
                            uploadOffset.toString(),
                        [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_COMMITTED_BYTES]:
                            uploadCommittedBytes.toString(),
                        [UPLOAD_COMMITTED_OFFSET_HEADERS.UPLOAD_LENGTH]: uploadLength.toString(),
                        'Cache-Control': 'no-store',
                    });
                    return null;
                },
            });
        },
    });
};

export default headUploadCommittedOffsetRoute;
