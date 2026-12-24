import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { GetApplicationReservedStorageByIdCommand } from '../../../../application/use-cases/applications/get-application-reserved-storage-by-id/get-application-reserved-storage-by-id.command.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../domain/constants/application.constants.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import { GetApplicationReservedStorageResponseSchema } from './storage.reserved.get.schema.ts';

const getApplicationReservedStorageRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/reserved',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get reserved storage for the authenticated application',
            description:
                'Get reserved bytes for the authenticated application, excluding used bytes. Requires an application bearer token.',
            tags: [OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            response: {
                200: GetApplicationReservedStorageResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const applicationId = request.getDecorator<string>(APPLICATION_ID_REQUEST_PROPERTY);
            const getApplicationReservedStorageByIdHandler = request.diScope.resolve(
                'getApplicationReservedStorageByIdHandler'
            );
            const command: GetApplicationReservedStorageByIdCommand = { applicationId };
            const result = await getApplicationReservedStorageByIdHandler.execute(command);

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

export default getApplicationReservedStorageRoute;
