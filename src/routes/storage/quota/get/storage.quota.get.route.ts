import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { GetApplicationQuotaStorageByIdCommand } from '../../../../application/use-cases/applications/get-application-quota-storage-by-id/get-application-quota-storage-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import { GetApplicationQuotaStorageResponseSchema } from './storage.quota.get.schema.ts';

const getApplicationQuotaStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/quota',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get assigned storage quota for the authenticated application',
            description:
                'Get assigned quota bytes for the authenticated application. Requires an application bearer token.',
            tags: [OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetApplicationQuotaStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const getApplicationQuotaStorageByIdHandler = request.diScope.resolve(
                'getApplicationQuotaStorageByIdHandler'
            );
            const command: GetApplicationQuotaStorageByIdCommand = { applicationId };
            const result = await getApplicationQuotaStorageByIdHandler.execute(command);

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

export default getApplicationQuotaStorageRoute;
