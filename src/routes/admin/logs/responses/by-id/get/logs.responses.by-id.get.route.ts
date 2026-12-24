import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../api/shared/respond.ts';
import type { GetResponseLogByIdCommand } from '../../../../../../application/use-cases/auditing/get-response-log-by-id/get-response-log-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    GetResponseLogByIdPathParametersSchema,
    GetResponseLogByIdResponseSchema,
} from './logs.responses.by-id.get.schema.ts';

const getResponseLogByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/responses/:responseLogId',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get response log by ID',
            description: 'Get a response log by its ID. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            params: GetResponseLogByIdPathParametersSchema,
            response: {
                200: GetResponseLogByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getResponseLogByIdHandler = request.diScope.resolve('getResponseLogByIdHandler');

            const command: GetResponseLogByIdCommand = {
                logId: request.params.responseLogId,
            };

            const result = await getResponseLogByIdHandler.execute(command);

            return replyFromResult({
                result,
                reply,
                failureMap: {
                    log_record_not_found: {
                        body: { error: true, message: 'Log record not found' },
                        statusCode: 404,
                    },
                },
                mapSuccess: (data) => data,
            });
        },
    });
};

export default getResponseLogByIdRoute;
