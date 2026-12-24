import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../../api/shared/respond.ts';
import type { AdminActionDeleteTokenByIdForApplicationByIdCommand } from '../../../../../../../application/use-cases/application-tokens/admin-action-delete-token-by-id-for-application-by-id/admin-action-delete-token-by-id-for-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../../schemas/error.schema.ts';
import {
    DeleteApplicationTokenByIdForApplicationByIdNoContentResponse,
    DeleteApplicationTokenByIdForApplicationByIdPathParametersSchema,
} from './applications.by-id.tokens.by-id.delete.schema.ts';

const deleteApplicationTokenByIdForApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (
    fastify
) => {
    fastify.route({
        method: 'DELETE',
        url: '/:applicationId/tokens/:tokenId',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Permanently delete an application token',
            description:
                'Permanently delete an application token and remove its database row. Requires an administrator bearer token.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            params: DeleteApplicationTokenByIdForApplicationByIdPathParametersSchema,
            response: {
                204: DeleteApplicationTokenByIdForApplicationByIdNoContentResponse,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionDeleteApplicationTokenByIdForApplicationByIdHandler =
                request.diScope.resolve(
                    'adminActionDeleteApplicationTokenByIdForApplicationByIdHandler'
                );

            const command: AdminActionDeleteTokenByIdForApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                tokenId: request.params.tokenId,
            };

            const result =
                await adminActionDeleteApplicationTokenByIdForApplicationByIdHandler.execute(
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
                successStatusCode: 204,
                mapSuccess: (value) => value,
            });
        },
    });
};

export default deleteApplicationTokenByIdForApplicationByIdRoute;
