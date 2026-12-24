import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { GetApplicationUsedStorageByIdCommand } from '../../../../../../../application/use-cases/applications/get-application-used-storage-by-id/get-application-used-storage-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    GetApplicationUsedStorageByIdPathParametersSchema,
    GetApplicationUsedStorageByIdResponseSchema,
} from './applications.by-id.storage.used.get.schema.ts';

const getApplicationUsedStorageByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId/storage/used',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get used storage for an application by ID',
            description:
                'Get used bytes for an application in any status, excluding reserved bytes. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.STORAGE],
            params: GetApplicationUsedStorageByIdPathParametersSchema,
            response: {
                200: GetApplicationUsedStorageByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getApplicationUsedStorageByIdHandler = request.diScope.resolve(
                'getApplicationUsedStorageByIdHandler'
            );
            const command: GetApplicationUsedStorageByIdCommand = {
                applicationId: request.params.applicationId,
            };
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

export default getApplicationUsedStorageByIdRoute;
