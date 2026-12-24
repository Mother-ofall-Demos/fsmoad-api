import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';
import type * as z from 'zod';

import { FileNameConflictQuerySchema } from '../../../api/schemas/file-name-conflict.schema.ts';
import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../api/shared/respond.ts';
import type { UploadSimpleFileCommand } from '../../../application/use-cases/files/upload-simple-file/upload-simple-file.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { SIMPLE_UPLOAD_HEADERS } from '../../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import type {
    ParsedMultipartUpload,
    ParsedUpload,
} from '../../../domain/schemas/storage-engine/simple-file-upload.schema.ts';
import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    UploadSimpleFileBinaryBodySchema,
    UploadSimpleFileBinaryHeadersSchema,
    UploadSimpleFileMultipartBodySchema,
    UploadSimpleFileResponseSchema,
} from './files.post.schema.ts';

const uploadSimpleFileRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route<{
        Body: ParsedUpload | ParsedMultipartUpload;
        Querystring: z.output<typeof FileNameConflictQuerySchema>;
    }>({
        method: 'POST',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        onRequest: async (request) => {
            const contentType = request.headers['content-type']
                // the content type of the incoming request, without any parameters (e.g., charset)
                ?.split(';', 1)[0]
                ?.trim()
                .toLowerCase();

            // reject requests with unsupported content types early
            if (
                contentType !== BUFFER_UPLOAD_CONTENT_TYPES.BINARY &&
                contentType !== BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART
            ) {
                throw fastify.httpErrors.unsupportedMediaType();
            }
        },
        schema: {
            action: 'Upload and save a file',
            description:
                'Save one file directly. Binary requests require the X-FSMOAD-workspace-id, X-FSMOAD-name, X-FSMOAD-namespace, and X-FSMOAD-mime-type headers.',
            tags: [OPENAPI_TAGS.FILES],
            querystring: FileNameConflictQuerySchema,
            body: {
                required: true,
                content: {
                    [BUFFER_UPLOAD_CONTENT_TYPES.BINARY]: {
                        schema: UploadSimpleFileBinaryBodySchema,
                    },
                    [BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART]: {
                        schema: UploadSimpleFileMultipartBodySchema,
                    },
                },
            },
            response: {
                200: UploadSimpleFileResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                413: apiErrorSchema,
                415: apiErrorSchema,
                500: apiErrorSchema,
                507: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const { buffer } = request.body;
            const { autoConfigName } = request.query;

            const uploadSimpleFileHandler = request.diScope.resolve('uploadSimpleFileHandler');

            let command: UploadSimpleFileCommand;
            if ('fields' in request.body) {
                command = {
                    applicationId,
                    ...request.body.fields,
                    buffer,
                    autoConfigName,
                    contentType: BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART,
                };
            } else {
                // find and validate the required headers for binary uploads
                const headers = UploadSimpleFileBinaryHeadersSchema.safeParse(request.headers);
                if (!headers.success) {
                    throw fastify.httpErrors.badRequest('Missing or invalid upload headers');
                }

                command = {
                    applicationId,
                    workspaceId: headers.data[SIMPLE_UPLOAD_HEADERS.WORKSPACE_ID],
                    name: headers.data[SIMPLE_UPLOAD_HEADERS.NAME],
                    namespace: headers.data[SIMPLE_UPLOAD_HEADERS.NAMESPACE],
                    mimeType: headers.data[SIMPLE_UPLOAD_HEADERS.MIME_TYPE],
                    buffer,
                    autoConfigName,
                    contentType: BUFFER_UPLOAD_CONTENT_TYPES.BINARY,
                };
            }

            const result = await uploadSimpleFileHandler.execute(command);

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
                    file_name_already_exists: {
                        body: { error: true, message: 'File name already exists' },
                        statusCode: 409,
                    },
                    requested_quota_exceeded_available: {
                        body: { error: true, message: 'Requested quota exceeded available' },
                        statusCode: 507,
                    },
                    unsupported_file_type: {
                        body: { error: true, message: 'Unknown or unsupported file type' },
                        statusCode: 415,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default uploadSimpleFileRoute;
