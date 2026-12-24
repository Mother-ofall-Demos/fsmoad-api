import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { AdminActionUpdateTokenByIdForApplicationByIdCommand } from '../../../../../../../application/use-cases/application-tokens/admin-action-update-token-by-id-for-application-by-id/admin-action-update-token-by-id-for-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    UpdateApplicationTokenByIdForApplicationByIdPathParametersSchema,
    UpdateApplicationTokenByIdForApplicationByIdRequestBodySchema,
    UpdateApplicationTokenByIdForApplicationByIdResponseSchema,
} from './applications.by-id.tokens.by-id.patch.schema.ts';

const updateApplicationTokenByIdForApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (
    fastify
) => {
    fastify.route({
        method: 'PATCH',
        url: '/:applicationId/tokens/:tokenId',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Update an application token name',
            description:
                'Update only the name of an application token. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            params: UpdateApplicationTokenByIdForApplicationByIdPathParametersSchema,
            body: UpdateApplicationTokenByIdForApplicationByIdRequestBodySchema,
            response: {
                200: UpdateApplicationTokenByIdForApplicationByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionUpdateApplicationTokenByIdForApplicationByIdHandler =
                request.diScope.resolve(
                    'adminActionUpdateApplicationTokenByIdForApplicationByIdHandler'
                );

            const command: AdminActionUpdateTokenByIdForApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                tokenId: request.params.tokenId,
                name: request.body.name,
            };

            const result =
                await adminActionUpdateApplicationTokenByIdForApplicationByIdHandler.execute(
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
                mapSuccess: (data) => data,
            });
        },
    });
};

export default updateApplicationTokenByIdForApplicationByIdRoute;
