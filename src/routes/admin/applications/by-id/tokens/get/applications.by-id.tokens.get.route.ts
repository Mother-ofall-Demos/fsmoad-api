import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../api/shared/respond.ts';
import type { AdminActionGetAllTokensForApplicationByIdCommand } from '../../../../../../application/use-cases/application-tokens/admin-action-get-all-tokens-for-application-by-id/admin-action-get-all-tokens-for-application-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    GetAllApplicationTokensByIdPathParametersSchema,
    GetAllApplicationTokensByIdRequestQuerySchema,
    GetAllApplicationTokensByIdResponseSchema,
} from './applications.by-id.tokens.get.schema.ts';

const getAllApplicationTokensForApplicationByIdRoute: FastifyPluginAsyncZodOpenApi = async (
    fastify
) => {
    fastify.route({
        method: 'GET',
        url: '/:applicationId/tokens',
        prefixTrailingSlash: 'no-slash',
        config: {
            rateLimit: false,
        },
        schema: {
            action: 'Get all tokens for an application by ID',
            description:
                'Get all application tokens by application ID. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            params: GetAllApplicationTokensByIdPathParametersSchema,
            querystring: GetAllApplicationTokensByIdRequestQuerySchema,
            response: {
                200: GetAllApplicationTokensByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const adminActionGetAllApplicationTokensForApplicationByIdHandler =
                request.diScope.resolve(
                    'adminActionGetAllApplicationTokensForApplicationByIdHandler'
                );

            const command: AdminActionGetAllTokensForApplicationByIdCommand = {
                applicationId: request.params.applicationId,
                pagination: {
                    page: request.query.page,
                    limit: request.query.limit,
                    ...(request.query.order === undefined ? {} : { order: request.query.order }),
                },
            };

            const result =
                await adminActionGetAllApplicationTokensForApplicationByIdHandler.execute(command);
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
                        body: { error: true, message: 'Application suspended' },
                        statusCode: 403,
                    },
                },
                mapSuccess: (data) => data,
            });
        },
    });
};

export default getAllApplicationTokensForApplicationByIdRoute;
