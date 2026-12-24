import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { AdminActionGetTokenByIdForApplicationByIdCommand } from '../../../../../../../application/use-cases/application-tokens/admin-action-get-token-by-id-for-application-by-id/admin-action-get-token-by-id-for-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    GetApplicationTokenByIdForApplicationByIdResponseSchema,
    GetApplicationTokenByIdForApplicationByIdSchema,
} from './applications.by-id.tokens.by-id.get.schema.ts';

const getApplicationTokenByIdForApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (
    fastify
) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId/tokens/:tokenId',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get an application token by ID',
            description:
                'Get an application token by ID for a specific application. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            params: GetApplicationTokenByIdForApplicationByIdSchema,
            response: {
                200: GetApplicationTokenByIdForApplicationByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetApplicationTokenByIdForApplicationByIdHandler =
                request.diScope.resolve(
                    'adminActionGetApplicationTokenByIdForApplicationByIdHandler'
                );

            const command: AdminActionGetTokenByIdForApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                tokenId: request.params.tokenId,
            };

            const result =
                await adminActionGetApplicationTokenByIdForApplicationByIdHandler.execute(command);
            reply.header('Cache-Control', 'no-store');

            return replyFromResult({
                result,
                reply,
                failureMap: {
                    application_not_found: {
                        body: { error: true, message: 'Application not found' },
                        statusCode: 404,
                    },
                    application_suspended: {
                        body: { error: true, message: 'Application suspended' },
                        statusCode: 403,
                    },
                    application_token_not_found: {
                        body: { error: true, message: 'Application token not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (data) => data,
            });
        },
    });
};

export default getApplicationTokenByIdForApplicationByIdRoute;
