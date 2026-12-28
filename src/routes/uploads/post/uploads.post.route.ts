import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../api/shared/respond.ts';
import type { CreateUploadSessionCommand } from '../../../application/use-cases/uploads/create-upload-session/create-upload-session.command.ts';
import { NOT_MUCH_QUOTA_TO_BE_RESERVED } from '../../../application/use-cases/uploads/create-upload-session/create-upload-session.result.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { failure } from '../../../domain/shared/result.shared.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    CreateUploadSessionRequestBodySchema,
    CreateUploadSessionRequestQuerySchema,
    CreateUploadSessionResponseSchema,
} from './uploads.post.schema.ts';

const createUploadSessionRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'POST',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Create an upload session and reserve storage',
            description:
                'Create an upload session and reserve space for the authenticated application',
            tags: [OPENAPI_TAGS.UPLOADS],
            body: CreateUploadSessionRequestBodySchema,
            querystring: CreateUploadSessionRequestQuerySchema,
            response: {
                200: CreateUploadSessionResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                415: apiErrorSchema,
                429: apiErrorSchema,
                500: apiErrorSchema,
                507: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const createUploadSessionHandler = request.diScope.resolve(
                'createUploadSessionHandler'
            );

            const { totalSizeBytes } = request.body;
            const result =
                totalSizeBytes === null
                    ? failure(NOT_MUCH_QUOTA_TO_BE_RESERVED)
                    : await createUploadSessionHandler.execute({
                          ...request.body,
                          totalSizeBytes,
                          applicationId,
                          autoConfigName: request.query.autoConfigName,
                      } satisfies CreateUploadSessionCommand);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                    workspace_not_found: {
                        body: { error: true, message: 'Workspace not found' },
                        statusCode: 404,
                    },
                    not_much_quota_to_be_reserved: {
                        body: { error: true, message: 'Not enough quota to reserve upload' },
                        statusCode: 507,
                    },
                    too_many_outstanding_uploads: {
                        body: { error: true, message: 'Too many outstanding upload sessions' },
                        statusCode: 409,
                    },
                    upload_creation_busy: {
                        body: { error: true, message: 'Too many concurrent upload creations' },
                        statusCode: 429,
                        headers: { 'Retry-After': '1' },
                    },
                    unsupported_file_type: {
                        body: { error: true, message: 'Unknown or unsupported file type' },
                        statusCode: 415,
                    },
                    file_name_already_exists: {
                        body: { error: true, message: 'File name already exists' },
                        statusCode: 409,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default createUploadSessionRoute;
