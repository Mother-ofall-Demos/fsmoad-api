import { type Cradle, fastifyAwilixPlugin } from '@fastify/awilix';
import { asValue, type AwilixContainer, createContainer, InjectionMode } from 'awilix';
import type { FastifyInstance } from 'fastify';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';
import { registerApplicationModules } from '../../bootstrap/di/register-modules.di.ts';

export interface DiPluginOptions {
    // Embedded applications/tests may supply registrations while retaining the normal disposal lifecycle.
    container?: AwilixContainer<Cradle>;
    // Runs after standard registration, before any lazy dependency is resolved.
    overrides?: (container: AwilixContainer<Cradle>, app: FastifyInstance) => void;
}

export default fp<DiPluginOptions>(
    async function diPlugin(app, options) {
        // Each server owns its container; tests and embedded servers must not share singleton state.
        const container =
            options.container ??
            createContainer<Cradle>({
                injectionMode: InjectionMode.PROXY,
                strict: true,
            });

        await app.register(fastifyAwilixPlugin, {
            container,
            disposeOnClose: true,
            disposeOnResponse: true,
            strictBooleanEnforced: true,
        });

        registerApplicationModules(container, app);
        options.overrides?.(container, app);

        // Scoped services receive the request's correlated logger rather than the process logger.
        app.addHook('onRequest', async (request) => {
            request.diScope.register({
                logger: asValue(request.log),
                requestId: asValue(request.id),
            });
        });
        // Upload clients can disconnect before a response; release their scoped resources as well.
        app.addHook('onRequestAbort', async (request) => {
            await request.diScope?.dispose();
        });
    },
    {
        name: PLUGIN_NAMES.DI,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT],
    }
);
