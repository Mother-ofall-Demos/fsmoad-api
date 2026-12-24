import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';
import type * as z from 'zod';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { UploadSessionPartFileChunkUploadCommand } from '../../../../application/use-cases/uploads/upload-session-part-file-chunk-upload/upload-session-part-file-chunk-upload.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import type { ParsedUpload } from '../../../../domain/schemas/storage-engine/simple-file-upload.schema.ts';
import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';
import {
    UploadSessionPartBinaryBodySchema,
    UploadSessionPartFailureMap,
    UploadSessionPartQuerySchema,
    UploadSessionPartResponses,
} from '../../upload-session-part.schema.ts';
import {
    PatchUploadSessionHeadersSchema,
    PatchUploadSessionPathParametersSchema,
} from './uploads.by-id.patch.schema.ts';

const patchUploadSessionRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route<{
        Body: ParsedUpload;
        Headers: z.output<typeof PatchUploadSessionHeadersSchema>;
        Params: z.output<typeof PatchUploadSessionPathParametersSchema>;
        Querystring: z.output<typeof UploadSessionPartQuerySchema>;
    }>({
        method: 'PATCH',
        url: '/:uploadId',
        onRequest: async (request) => {
            const contentType = request.headers['content-type']
                ?.split(';', 1)[0]
                ?.trim()
                .toLowerCase();
            if (contentType !== BUFFER_UPLOAD_CONTENT_TYPES.BINARY) {
                throw fastify.httpErrors.unsupportedMediaType();
            }
        },
        schema: {
            action: 'Upload a session part by byte offset',
            description:
                'Upload the complete bytes of the part starting at Upload-Offset. The body must match its byte range and be at most 5 MiB.',
            tags: [OPENAPI_TAGS.UPLOADS],
            params: PatchUploadSessionPathParametersSchema,
            headers: PatchUploadSessionHeadersSchema,
            querystring: UploadSessionPartQuerySchema,
            body: {
                required: true,
                content: {
                    [BUFFER_UPLOAD_CONTENT_TYPES.BINARY]: {
                        schema: UploadSessionPartBinaryBodySchema,
                    },
                },
            },
            response: UploadSessionPartResponses,
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const command: UploadSessionPartFileChunkUploadCommand = {
                applicationId,
                uploadSessionId: request.params.uploadId,
                partOffset: request.headers['upload-offset'],
                chunkData: request.body.buffer,
                retryFailureAttempt: request.query.retryFailureAttempt,
            };
            const handler = request.diScope.resolve('uploadSessionPartFileChunkUploadHandler');
            const result = await handler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: UploadSessionPartFailureMap,
                mapSuccess: (part) => {
                    reply.header('Cache-Control', 'no-store');
                    return part;
                },
            });
        },
    });
};

export default patchUploadSessionRoute;
