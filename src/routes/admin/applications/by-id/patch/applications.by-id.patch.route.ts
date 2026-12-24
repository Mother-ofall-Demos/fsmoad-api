import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { AdminActionUpdateApplicationByIdCommand } from '../../../../../application/use-cases/applications/admin-action-update-application-by-id/admin-action-update-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    UpdateApplicationByIdPathParametersSchema,
    UpdateApplicationByIdRequestBodySchema,
    UpdateApplicationByIdResponseSchema,
} from './applications.by-id.patch.schema.ts';

const updateApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:applicationId',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Update an application by ID',
            description: 'Update an application by ID. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            params: UpdateApplicationByIdPathParametersSchema,
            body: UpdateApplicationByIdRequestBodySchema,
            response: {
                200: UpdateApplicationByIdResponseSchema,
                401: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionUpdateApplicationByIdHandler = request.diScope.resolve(
                'adminActionUpdateApplicationByIdHandler'
            );

            const command: AdminActionUpdateApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                ...request.body,
            };

            const result = await adminActionUpdateApplicationByIdHandler.execute(command);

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

export default updateApplicationByIdRoute;
