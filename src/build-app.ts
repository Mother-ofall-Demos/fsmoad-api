import './config/utc.config.ts';

import Fastify, { type FastifyServerOptions } from 'fastify';

import { serviceApp, type ServiceAppOptions } from './app.ts';
import { resolveEnvironment } from './config/environment.config.ts';
import { ServerConfig } from './config/server.config.ts';

// Keep process-level construction separate from the reusable serviceApp plugin.
export function buildApp(options: FastifyServerOptions = {}, appOptions: ServiceAppOptions = {}) {
    // Honor both source switches before construction without leaking .env values into process.env.
    const environment = resolveEnvironment(appOptions.environment);
    const serverConfig = new ServerConfig(environment);
    const serverOptions: FastifyServerOptions = {
        ...serverConfig.toFastifyOptions(),
        ...options,
        logger: options.logger ?? serverConfig.logger,
    };
    if (options.loggerInstance) {
        delete serverOptions.logger;
    }
    const app = Fastify(serverOptions);
    app.register(serviceApp, { ...appOptions, environment: { resolved: environment } });
    return app;
}
