import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import type { GetRequestLogStatisticsCommand } from '../../../../../../application/use-cases/auditing/get-request-log-statistics/get-request-log-statistics.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    GetRequestLogStatisticsRequestQuerySchema,
    GetRequestLogStatisticsResponseSchema,
} from './logs.requests.statistics.get.schema.ts';

const getRequestLogStatisticsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/requests/statistics',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get request log statistics',
            description:
                'Get global request audit statistics for a period. Requires an administrator bearer token. Counts audit rows; percentages use all rows in the period. Traffic averages use the full period; peaks use UTC calendar minutes and hours. Null and empty object/array metadata count as absent. TRACE and QUERY method counts are included when present.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            querystring: GetRequestLogStatisticsRequestQuerySchema,
            response: {
                200: GetRequestLogStatisticsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getRequestLogStatisticsHandler = request.diScope.resolve(
                'getRequestLogStatisticsHandler'
            );

            const command: GetRequestLogStatisticsCommand = request.query;

            const result = await getRequestLogStatisticsHandler.execute(command);

            return reply.status(200).send(result);
        },
    });
};

export default getRequestLogStatisticsRoute;
