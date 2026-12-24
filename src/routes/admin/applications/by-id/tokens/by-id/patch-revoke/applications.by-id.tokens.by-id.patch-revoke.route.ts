import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { AdminActionRevokeTokenByIdForApplicationByIdCommand } from '../../../../../../../application/use-cases/application-tokens/admin-action-revoke-token-by-id-for-application-by-id/admin-action-revoke-token-by-id-for-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    RevokeApplicationTokenByIdForApplicationByIdPathParametersSchema,
    RevokeApplicationTokenByIdForApplicationByIdResponseSchema,
} from './applications.by-id.tokens.by-id.patch-revoke.schema.ts';

const revokeApplicationTokenByIdForApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (
    fastify
) => {
    fastify.route({
        method: 'PATCH',
        url: '/:applicationId/tokens/:tokenId/revoke',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Revoke an application token',
            description:
                'Revoke an application token using the current UTC time, preserving an existing revocation timestamp. No request body is required. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            params: RevokeApplicationTokenByIdForApplicationByIdPathParametersSchema,
            response: {
                200: RevokeApplicationTokenByIdForApplicationByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionRevokeApplicationTokenByIdForApplicationByIdHandler =
                request.diScope.resolve(
                    'adminActionRevokeApplicationTokenByIdForApplicationByIdHandler'
                );

            const command: AdminActionRevokeTokenByIdForApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                tokenId: request.params.tokenId,
            };

            const result =
                await adminActionRevokeApplicationTokenByIdForApplicationByIdHandler.execute(
                    command
                );

            return replyFromResult({
                reply,
                result,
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
                mapSuccess: (value) => value,
            });
        },
    });
};

export default revokeApplicationTokenByIdForApplicationByIdRoute;
