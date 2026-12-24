import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../api/shared/respond.ts';
import type { GetApplicationStorageByIdCommand } from '../../../application/use-cases/applications/get-application-storage-by-id/get-application-storage-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../schemas/error.schema.ts';
import { GetApplicationStorageResponseSchema } from './storage.get.schema.ts';

const getApplicationStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get storage information for the authenticated application',
            description: 'Get application storage information',
            tags: [OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetApplicationStorageResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);

            const getApplicationStorageByIdHandler = request.diScope.resolve(
                'getApplicationStorageByIdHandler'
            );

            const command: GetApplicationStorageByIdCommand = {
                applicationId,
            };

            const result = await getApplicationStorageByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default getApplicationStorageRoute;
