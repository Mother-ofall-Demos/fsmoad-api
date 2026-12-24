import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { AdminActionGetApplicationByIdCommand } from '../../../../../application/use-cases/applications/admin-action-get-application-by-id/admin-action-get-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    GetApplicationByIdPathParametersSchema,
    GetApplicationByIdResponseSchema,
} from './applications.by-id.get.schema.ts';

const getApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get an application by ID',
            description: 'Get an application by its ID. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            params: GetApplicationByIdPathParametersSchema,
            response: {
                200: GetApplicationByIdResponseSchema,
                401: apiErrorSchema,
                404: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetApplicationByIdHandler = request.diScope.resolve(
                'adminActionGetApplicationByIdHandler'
            );

            const command: AdminActionGetApplicationByIdCommand = {
                applicationId: request.params.applicationId,
            };

            const result = await adminActionGetApplicationByIdHandler.execute(command);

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

export default getApplicationByIdRoute;
