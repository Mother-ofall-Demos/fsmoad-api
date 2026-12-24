import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { GetAllResponseLogsCommand } from '../../../../../application/use-cases/auditing/get-all-response-logs/get-all-response-logs.command.ts';
import { InvalidPaginationCursorError } from '../../../../../domain/errors/domain.error.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    GetAllResponseLogsRequestQuerySchema,
    GetAllResponseLogsResponseSchema,
} from './logs.responses.get.schema.ts';

const getAllResponseLogsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/responses',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get all response logs',
            description:
                'Get response audit logs across all applications, including responses without an application. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            querystring: GetAllResponseLogsRequestQuerySchema,
            response: {
                200: GetAllResponseLogsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getAllResponseLogsHandler = request.diScope.resolve('getAllResponseLogsHandler');

            const { cursorId, cursorCreatedAt, direction, limit, order, ...filters } =
                request.query;

            const command: GetAllResponseLogsCommand = {
                pagination: {
                    ...(cursorId === undefined ? {} : { cursorId, cursorCreatedAt }),
                    direction,
                    limit,
                    ...(order === undefined ? {} : { order }),
                },
                filters,
            };

            try {
                const result = await getAllResponseLogsHandler.execute(command);
                return reply.status(200).send(result);
            } catch (error) {
                if (error instanceof InvalidPaginationCursorError)
                    return reply.badRequest(error.message);
                throw error;
            }
        },
    });
};

export default getAllResponseLogsRoute;
