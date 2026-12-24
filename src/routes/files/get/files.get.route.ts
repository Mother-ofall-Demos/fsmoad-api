import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import type { GetAllApplicationFilesCommand } from '../../../application/use-cases/files/get-all-application-files/get-all-application-files.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { DEFAULT_FILE_STATUS_FILTER } from '../../../domain/constants/file.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import {
    GetAllApplicationFilesQueryParametersSchema,
    GetAllApplicationFilesResponseSchema,
} from './files.get.schema.ts';

const getAllApplicationFilesRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        schema: {
            action: 'Get all file metadata for the authenticated application',
            description: `Retrieve all files metadata for the application. The default status is ${DEFAULT_FILE_STATUS_FILTER}.`,
            tags: [OPENAPI_TAGS.FILES],
            querystring: GetAllApplicationFilesQueryParametersSchema,
            response: {
                200: GetAllApplicationFilesResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getAllApplicationFilesHandler = request.diScope.resolve(
                'getAllApplicationFilesHandler'
            );

            const command: GetAllApplicationFilesCommand = {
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

            const result = await getAllApplicationFilesHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getAllApplicationFilesRoute;
