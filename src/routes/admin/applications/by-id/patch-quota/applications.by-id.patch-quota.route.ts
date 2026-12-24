import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../api/shared/respond.ts';
import type { AdminActionChangeApplicationQuotaByIdCommand } from '../../../../../application/use-cases/applications/admin-action-change-application-quota-by-id/admin-action-change-application-quota-by-id.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    ChangeApplicationQuotaByIdPathParametersSchema,
    ChangeApplicationQuotaByIdRequestBodySchema,
    ChangeApplicationQuotaByIdResponseSchema,
} from './applications.by-id.patch-quota.schema.ts';

const changeApplicationQuotaByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'PATCH',
        url: '/:applicationId/quota',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Change an application quota by ID',
            description:
                'Change an application quota by ID. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            params: ChangeApplicationQuotaByIdPathParametersSchema,
            body: ChangeApplicationQuotaByIdRequestBodySchema,
            response: {
                200: ChangeApplicationQuotaByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                409: apiErrorSchema,
                413: apiErrorSchema,
                415: apiErrorSchema,
                500: apiErrorSchema,
                507: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionChangeApplicationQuotaByIdHandler = request.diScope.resolve(
                'adminActionChangeApplicationQuotaByIdHandler'
            );

            const command: AdminActionChangeApplicationQuotaByIdCommand = {
                applicationId: request.params.applicationId,
                newQuota: request.body.newQuota,
            };

            const result = await adminActionChangeApplicationQuotaByIdHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                    requested_quota_less_than_used_and_reserved: {
                        body: {
                            error: true,
                            message: 'Requested quota is less than used and reserved bytes',
                        },
                        statusCode: 409,
                    },
                    requested_quota_exceeded_available: {
                        body: { error: true, message: 'Requested quota exceeded available' },
                        statusCode: 507,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default changeApplicationQuotaByIdRoute;
