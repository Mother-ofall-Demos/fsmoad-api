import type { FastifyPluginAsyncZodOpenApi, FastifyZodOpenApiSchema } from 'fastify-zod-openapi';

import { OPENAPI_TAGS } from '../../../../../../api/shared/openapi-tags.ts';
import { replyFromResult } from '../../../../../../api/shared/respond.ts';
import type { GetRequestLogByIdCommand } from '../../../../../../application/use-cases/auditing/get-request-log-by-id/get-request-log-by-id.command.ts';
import { apiErrorSchema } from '../../../../../../schemas/error.schema.ts';
import {
    GetRequestLogByIdPathParametersSchema,
    GetRequestLogByIdResponseSchema,
} from './logs.requests.by-id.get.schema.ts';

const getRequestLogByIdRoute: FastifyPluginAsyncZodOpenApi = async (fastify) => {
    fastify.route({
        method: 'GET',
        url: '/requests/:requestLogId',
        prefixTrailingSlash: 'no-slash',
        config: { rateLimit: false },
        schema: {
            action: 'Get request log by ID',
            description: 'Get a request log by its ID. Requires an administrator bearer token',
            tags: [OPENAPI_TAGS.ADMIN, OPENAPI_TAGS.LOGS],
            params: GetRequestLogByIdPathParametersSchema,
            response: {
                200: GetRequestLogByIdResponseSchema,
                400: apiErrorSchema,
                401: apiErrorSchema,
                403: apiErrorSchema,
                404: apiErrorSchema,
                500: apiErrorSchema,
            },
        } satisfies FastifyZodOpenApiSchema,
        handler: async (request, reply) => {
            const getRequestLogByIdHandler = request.diScope.resolve('getRequestLogByIdHandler');

            const command: GetRequestLogByIdCommand = {
                logId: request.params.requestLogId,
            };

            const result = await getRequestLogByIdHandler.execute(command);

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

export default getRequestLogByIdRoute;
