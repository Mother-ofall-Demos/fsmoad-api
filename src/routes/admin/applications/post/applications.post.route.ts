import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../api/shared/respond.ts';
import type { AdminActionCreateApplicationCommand } from '../../../../application/use-cases/applications/admin-action-create-application/admin-action-create-application.command.ts';
import { apiErrorSchema } from '../../../../schemas/error.schema.ts';
import {
    CreateNewApplicationRequestBodySchema,
    CreateNewApplicationResponseSchema,
} from './applications.post.schema.ts';

const createNewApplicationRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'POST',
        url: '/',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Create an application',
            description: 'Create a new application. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS],
            body: CreateNewApplicationRequestBodySchema,
            response: {
                200: CreateNewApplicationResponseSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                507: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionCreateApplicationHandler = request.diScope.resolve(
                'adminActionCreateApplicationHandler'
            );

            const command: AdminActionCreateApplicationCommand = request.body;

            const result = await adminActionCreateApplicationHandler.execute(command);

            return replyFromResult({
                reply,
                result,
                failureMap: {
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

export default createNewApplicationRoute;
