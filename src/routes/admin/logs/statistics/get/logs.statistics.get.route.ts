import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../api/shared/openapi-tags.ts';
import type { GetLogStatisticsCommand } from '../../../../../application/use-cases/auditing/get-log-statistics/get-log-statistics.command.ts';
import { apiErrorSchema } from '../../../../../schemas/error.schema.ts';
import {
    GetLogStatisticsRequestQuerySchema,
    GetLogStatisticsResponseSchema,
} from './logs.statistics.get.schema.ts';

const getLogStatisticsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/statistics',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get log statistics',
            description:
                'Get complete request and response audit statistics under requests and responses for the same inclusive/exclusive period. Requires an administrator bearer token. Defaults to the current UTC day. The interval parameter applies to the request time series only. Each section retains its existing DTO, including period and generatedAt; response byte totals are decimal strings.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            querystring: GetLogStatisticsRequestQuerySchema,
            response: {
                200: GetLogStatisticsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getLogStatisticsHandler = request.diScope.resolve('getLogStatisticsHandler');

            const command: GetLogStatisticsCommand = request.query;

            const result = await getLogStatisticsHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getLogStatisticsRoute;
