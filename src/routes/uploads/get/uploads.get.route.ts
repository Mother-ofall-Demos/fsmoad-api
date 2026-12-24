import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import type { GetAllApplicationUploadsCommand } from '../../../application/use-cases/uploads/get-all-application-uploads/get-all-application-uploads.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { DEFAULT_UPLOAD_SESSION_STATUS } from '../../../domain/constants/upload-session.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    GetAllApplicationUploadSessionsQueryParametersSchema,
    GetAllApplicationUploadSessionsResponseSchema,
} from './uploads.get.schema.ts';

const getAllApplicationUploadSessionsRoutes: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Get all upload session metadata for the authenticated application',
            description: `Retrieve all application upload sessions metadata. The default status is ${DEFAULT_UPLOAD_SESSION_STATUS}`,
            tags: [OPENAPI_TAGS.UPLOADS],
            querystring: GetAllApplicationUploadSessionsQueryParametersSchema,
            response: {
                200: GetAllApplicationUploadSessionsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getAllApplicationUploadsHandler = request.diScope.resolve(
                'getAllApplicationUploadsHandler'
            );

            const command: GetAllApplicationUploadsCommand = {
                pagination: {
                    page: request.query.page,
                    limit: request.query.limit,
                    ...(request.query.order === undefined ? {} : { order: request.query.order }),
                },
                filters: {
                    applicationId,
                    ...(request.query.q === undefined ? {} : { q: request.query.q }),
                    ...(request.query.workspaceId === undefined
                        ? {}
                        : { workspaceId: request.query.workspaceId }),
                    ...(request.query.namespace === undefined
                        ? {}
                        : { namespace: request.query.namespace }),
                    ...(request.query.mimeType === undefined
                        ? {}
                        : { mimeType: request.query.mimeType }),
                    ...(request.query.extension === undefined
                        ? {}
                        : { extension: request.query.extension }),
                    ...(request.query.status === undefined ? {} : { status: request.query.status }),
                },
            };

            const result = await getAllApplicationUploadsHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getAllApplicationUploadSessionsRoutes;
