import './config/utc.config.ts';

import { fastifyAutoload as AutoLoad } from '@fastify/autoload';
import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import fp from 'fastify-plugin';
import { serializerCompiler, validatorCompiler } from 'fastify-zod-openapi';

import { createApiErrorResponse } from './api/errors/error-response.ts';
import { SUPPORTED_FASTIFY_VERSIONS } from './api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from './api/shared/plugin-names.ts';
import auditingPlugin from './plugins/app/auditing.plugin.ts';
import type { DiPluginOptions } from './plugins/app/di.plugin.ts';
import errorHandlerPlugin from './plugins/app/error-handler.plugin.ts';
import requestContextPlugin from './plugins/app/request-context.plugin.ts';
import routesPlugin from './plugins/app/routes.plugin.ts';
import type { EnvironmentPluginOptions } from './plugins/external/environment.plugin.ts';

export interface ServiceAppOptions extends DiPluginOptions {
    environment?: EnvironmentPluginOptions;
}

export async function serviceApp(fastify: FastifyInstance, options: ServiceAppOptions) {
    // Route inputs, outputs, and OpenAPI documentation share the same Zod schemas.
    fastify.setValidatorCompiler(validatorCompiler);
    fastify.setSerializerCompiler(serializerCompiler);

    // Install these before autoload so child contexts inherit error handling and correlation headers.
    await fastify.register(errorHandlerPlugin);
    await fastify.register(requestContextPlugin);
    await fastify.register(auditingPlugin);

    // Autoload honors plugin dependency metadata, so environment validation precedes its consumers.
    await fastify.register(AutoLoad, {
        dir: `${import.meta.dirname}/plugins/external`,
        matchFilter: (path) => path.endsWith('.plugin.ts'),
        options: { ...options.environment },
    });

    // Unmatched routes must consume the shared IP budget before body parsing can reject a request.
    const limitUnmatchedRequest = fastify.rateLimit();
    fastify.addHook('onRequest', async (request, reply) => {
        if (request.is404) await limitUnmatchedRequest.call(fastify, request, reply);
    });

    fastify.setNotFoundHandler((request: FastifyRequest, reply: FastifyReply) => {
        request.log.warn(
            { request: { method: request.method, route: request.routeOptions.url } },
            'Resource not found'
        );
        reply.code(404).header('Cache-Control', 'no-store');
        return createApiErrorResponse(404, 'Not found', request.id);
    });

    await fastify.register(AutoLoad, {
        dir: `${import.meta.dirname}/plugins/app`,
        matchFilter: (path) => path.endsWith('.plugin.ts'),
        // Explicitly registered plugins must not run twice or register routes before DI is ready.
        ignorePattern: /(?:routes|error-handler|request-context|auditing)\.plugin\.ts$/,
        options: { ...options },
    });

    // Route modules declare their URLs after infrastructure and application services have initialized.
    await fastify.register(routesPlugin);

    // Close hooks run in reverse registration order, so drain response audits before DI disposal.
    fastify.addHook('onClose', fastify.drainResponseAudits);
}

// Share infrastructure decorators with the server bootstrap and embedded application factories.
export default fp(serviceApp, {
    name: PLUGIN_NAMES.SERVICE_APP,
    fastify: SUPPORTED_FASTIFY_VERSIONS,
});
