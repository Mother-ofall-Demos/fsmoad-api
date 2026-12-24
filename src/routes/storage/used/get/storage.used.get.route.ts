import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { GetApplicationUsedStorageByIdCommand } from '../../../../application/use-cases/applications/get-application-used-storage-by-id/get-application-used-storage-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import { GetApplicationUsedStorageResponseSchema } from './storage.used.get.schema.ts';

const getApplicationUsedStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/used',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get used storage for the authenticated application',
            description:
                'Get used bytes for the authenticated application, excluding reserved bytes. Requires an application bearer token.',
            tags: [OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetApplicationUsedStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const getApplicationUsedStorageByIdHandler = request.diScope.resolve(
                'getApplicationUsedStorageByIdHandler'
            );
            const command: GetApplicationUsedStorageByIdCommand = { applicationId };
            const result = await getApplicationUsedStorageByIdHandler.execute(command);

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

export default getApplicationUsedStorageRoute;
