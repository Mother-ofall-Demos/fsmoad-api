import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../api/shared/respond.ts';
import type { AdminActionCreateTokenForApplicationByIdCommand } from '../../../../../../application/use-cases/application-tokens/admin-action-create-token-for-application-by-id/admin-action-create-token-for-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    CreateNewApplicationTokenBodySchema,
    CreateNewApplicationTokenPathParametersSchema,
    CreateNewApplicationTokenResponseSchema,
} from './applications.by-id.tokens.post.schema.ts';

const createNewApplicationTokenByApplicationIdRoute: FastifyPluginAsyncZodOpenApi = async (
    fastify
) => {
    fastify.route({
        method: 'POST',
        url: '/:applicationId/tokens',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Create a token for an application by ID',
            description:
                'Create a new application token for the specified application ID. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            params: CreateNewApplicationTokenPathParametersSchema,
            body: CreateNewApplicationTokenBodySchema,
            response: {
                200: CreateNewApplicationTokenResponseSchema,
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
            const adminActionCreateTokenForApplicationByIdHandler = request.diScope.resolve(
                'adminActionCreateTokenForApplicationByIdHandler'
            );

            const command: AdminActionCreateTokenForApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                token: request.body,
            };

            const result = await adminActionCreateTokenForApplicationByIdHandler.execute(command);
            reply.header('Cache-Control', 'no-store');

            return replyFromResult({
                reply,
                result,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                    application_suspended: {
                        body: {
                            error: true,
                            message:
                                'Application is suspended. No key could be created when the application is suspended.',
                        },
                        statusCode: 403,
                    },
                },
                mapSuccess: (value) => value,
            });
        },
    });
};

export default createNewApplicationTokenByApplicationIdRoute;
