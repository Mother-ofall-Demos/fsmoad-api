import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { GetApplicationReservedStorageByIdCommand } from '../../../../../../../application/use-cases/applications/get-application-reserved-storage-by-id/get-application-reserved-storage-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    GetApplicationReservedStorageByIdPathParametersSchema,
    GetApplicationReservedStorageByIdResponseSchema,
} from './applications.by-id.storage.reserved.get.schema.ts';

const getApplicationReservedStorageByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId/storage/reserved',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get reserved storage for an application by ID',
            description:
                'Get reserved bytes for an application in any status. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            params: GetApplicationReservedStorageByIdPathParametersSchema,
            response: {
                200: GetApplicationReservedStorageByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getApplicationReservedStorageByIdHandler = request.diScope.resolve(
                'getApplicationReservedStorageByIdHandler'
            );
            const command: GetApplicationReservedStorageByIdCommand = {
                applicationId: request.params.applicationId,
            };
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

export default getApplicationReservedStorageByIdRoute;
