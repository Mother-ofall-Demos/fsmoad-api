import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { AdminActionUpdateApplicationStatusByIdCommand } from '../../../../../application/use-cases/applications/admin-action-update-application-status-by-id/admin-action-update-application-status-by-id.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    UpdateApplicationStatusByIdPathParametersSchema,
    UpdateApplicationStatusByIdRequestBodySchema,
    UpdateApplicationStatusByIdResponseSchema,
} from './applications.by-id.patch-status.schema.ts';

const updateApplicationStatusByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:applicationId/status',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Update an application status by ID',
            description:
                'Update an application status by ID. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            params: UpdateApplicationStatusByIdPathParametersSchema,
            body: UpdateApplicationStatusByIdRequestBodySchema,
            response: {
                200: UpdateApplicationStatusByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                413: apiErrorSchema,
                415: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionUpdateApplicationStatusByIdHandler = request.diScope.resolve(
                'adminActionUpdateApplicationStatusByIdHandler'
            );

            const command: AdminActionUpdateApplicationStatusByIdCommand = {
                applicationId: request.params.applicationId,
                newStatus: request.body.newStatus,
            };

            const result = await adminActionUpdateApplicationStatusByIdHandler.execute(command);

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

export default updateApplicationStatusByIdRoute;
