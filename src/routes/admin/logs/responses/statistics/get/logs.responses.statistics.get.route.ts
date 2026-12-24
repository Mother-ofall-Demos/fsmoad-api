import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import type { GetResponseLogStatisticsCommand } from '../../../../../../application/use-cases/auditing/get-response-log-statistics/get-response-log-statistics.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    GetResponseLogStatisticsRequestQuerySchema,
    GetResponseLogStatisticsResponseSchema,
} from './logs.responses.statistics.get.schema.ts';

const getResponseLogStatisticsRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/responses/statistics',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get response log statistics',
            description:
                'Get global response log statistics for an inclusive/exclusive period. Requires an administrator bearer token. All recorded response logs are HTTP access logs; operational/audit counts and totalBytesReceived are zero because they are not recorded. totalBytesSent sums recorded response contentLength values, using a decimal string to preserve precision. Response times are milliseconds; averages and continuously interpolated percentiles round to two decimals. errorRate is the percentage of HTTP responses with a 4xx or 5xx status. All supported HTTP methods are always included, with zero counts when absent. Empty periods return zero measurements and method counts, with an empty status breakdown.',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            querystring: GetResponseLogStatisticsRequestQuerySchema,
            response: {
                200: GetResponseLogStatisticsResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getResponseLogStatisticsHandler = request.diScope.resolve(
                'getResponseLogStatisticsHandler'
            );
            const command: GetResponseLogStatisticsCommand = request.query;
            const result = await getResponseLogStatisticsHandler.execute(command);
            return reply.status(200).send(result);
        },
    });
};

export default getResponseLogStatisticsRoute;
