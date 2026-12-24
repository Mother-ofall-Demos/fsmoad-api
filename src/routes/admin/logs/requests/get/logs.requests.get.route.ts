import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { GetAllRequestLogsCommand } from '../../../../../application/use-cases/auditing/get-all-request-logs/get-all-request-logs.command.ts';
import { InvalidPaginationCursorError } from '../../../../../domain/errors/domain.error.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    GetAllRequestLogsRequestQuerySchema,
    GetAllRequestLogsResponseSchema,
} from './logs.requests.get.schema.ts';

const getAllRequestLogsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/requests',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get all request logs',
            description:
                'Get request audit logs across all applications, including requests without an application. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            querystring: GetAllRequestLogsRequestQuerySchema,
            response: {
                200: GetAllRequestLogsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getAllRequestLogsHandler = request.diScope.resolve('getAllRequestLogsHandler');

            const { cursorId, cursorCreatedAt, direction, limit, order, ...filters } =
                request.query;

            const command: GetAllRequestLogsCommand = {
                pagination: {
                    ...(cursorId === undefined ? {} : { cursorId, cursorCreatedAt }),
                    direction,
                    limit,
                    ...(order === undefined ? {} : { order }),
                },
                filters,
            };

            try {
                const result = await getAllRequestLogsHandler.execute(command);
                return reply.status(200).send(result);
            } catch (error) {
                if (error instanceof InvalidPaginationCursorError) {
                    return reply.badRequest(error.message);
                }
                throw error;
            }
        },
    });
};

export default getAllRequestLogsRoute;
