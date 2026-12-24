import type { FastifyError } from 'fastify';
import fp from 'fastify-plugin';

import { createApiErrorResponse } from '../../api/errors/error-response.ts';
import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

interface HttpFailure extends FastifyError {
    headers?: Record<string, string | string[]>;
}

export default fp(
    async function errorHandlerPlugin(app) {
        app.setErrorHandler<HttpFailure>((error, request, reply) => {
            const statusCode =
                error.statusCode &&
                Number.isInteger(error.statusCode) &&
                error.statusCode >= 400 &&
                error.statusCode <= 599
                    ? error.statusCode
                    : 500;
            if (statusCode >= 500) {
                request.log.error({ err: error }, 'Request failed');
            } else {
                request.log.warn({ err: error }, 'Request rejected');
            }

            // Hide server exception messages/stacks and summarize validation failures without input values.
            const message = error.validation ? 'Request validation failed' : error.message;

            // Preserve protocol headers such as Retry-After supplied by trusted HTTP errors.
            if (error.headers) reply.headers(error.headers);

            // Error responses must not be cached as if they were downloadable file contents.
            // Keep handler payloads typed from the same Zod contract used by route response schemas.
            const response = createApiErrorResponse(statusCode, message, request.id);
            return reply
                .code(statusCode)
                .type('application/json')
                .header('Cache-Control', 'no-store')
                .send(response);
        });
    },
    // Install before either autoload pass so every child context inherits the error handler.
    { name: PLUGIN_NAMES.ERROR_HANDLER, fastify: SUPPORTED_FASTIFY_VERSIONS }
);
