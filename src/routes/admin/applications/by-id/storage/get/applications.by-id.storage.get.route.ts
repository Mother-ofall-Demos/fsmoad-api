import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../api/shared/respond.ts';
import type { GetApplicationStorageByIdCommand } from '../../../../../../application/use-cases/applications/get-application-storage-by-id/get-application-storage-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    GetApplicationStorageByIdPathParametersSchema,
    GetApplicationStorageByIdResponseSchema,
} from './applications.by-id.storage.get.schema.ts';

const getApplicationStorageByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId/storage',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get storage information for an application by ID',
            description:
                'Get storage counters for an application in any status. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            params: GetApplicationStorageByIdPathParametersSchema,
            response: {
                200: GetApplicationStorageByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getApplicationStorageByIdHandler = request.diScope.resolve(
                'getApplicationStorageByIdHandler'
            );
            const command: GetApplicationStorageByIdCommand = {
                applicationId: request.params.applicationId,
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

export default getApplicationStorageByIdRoute;
