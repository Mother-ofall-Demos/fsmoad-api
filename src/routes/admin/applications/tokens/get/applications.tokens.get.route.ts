import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { AdminActionGetAllTokensCommand } from '../../../../../application/use-cases/application-tokens/admin-action-get-all-tokens/admin-action-get-all-tokens.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    GetAllApplicationTokensRequestQuerySchema,
    GetAllApplicationTokensResponseSchema,
} from './applications.tokens.get.schema.ts';

const getAllApplicationTokensRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/tokens',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get all application tokens',
            description:
                'Get all stored application tokens across every application, including expired and revoked tokens and tokens owned by suspended or deleted applications. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.APPLICATIONS, OPENAPI_TAGS.APPLICATION_TOKENS],
            querystring: GetAllApplicationTokensRequestQuerySchema,
            response: {
                200: GetAllApplicationTokensResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const handler = request.diScope.resolve('adminActionGetAllApplicationTokensHandler');
            const command: AdminActionGetAllTokensCommand = {
                pagination: {
                    page: request.query.page,
                    limit: request.query.limit,
                    ...(request.query.order === undefined ? {} : { order: request.query.order }),
                },
            };

            const result = await handler.execute(command);
            reply.header('Cache-Control', 'no-store');
            return reply.status(200).send(result);
        },
    });
};

export default getAllApplicationTokensRoute;
