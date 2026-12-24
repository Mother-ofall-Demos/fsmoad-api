import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { GetApplicationQuotaStorageByIdCommand } from '../../../../../../../application/use-cases/applications/get-application-quota-storage-by-id/get-application-quota-storage-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    GetApplicationQuotaStorageByIdPathParametersSchema,
    GetApplicationQuotaStorageByIdResponseSchema,
} from './applications.by-id.storage.quota.get.schema.ts';

const getApplicationQuotaStorageByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId/storage/quota',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get assigned storage quota for an application by ID',
            description:
                'Get assigned quota bytes for an application in any status. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            params: GetApplicationQuotaStorageByIdPathParametersSchema,
            response: {
                200: GetApplicationQuotaStorageByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getApplicationQuotaStorageByIdHandler = request.diScope.resolve(
                'getApplicationQuotaStorageByIdHandler'
            );
            const command: GetApplicationQuotaStorageByIdCommand = {
                applicationId: request.params.applicationId,
            };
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

export default getApplicationQuotaStorageByIdRoute;
