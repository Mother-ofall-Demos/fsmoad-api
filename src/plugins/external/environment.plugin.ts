import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';
import {
    type EnvironmentConfig,
    type EnvironmentOptions,
    resolveEnvironment,
} from '../../config/environment.config.ts';

export interface EnvironmentPluginOptions extends EnvironmentOptions {
    // The factory supplies its validated snapshot; direct plugin registration resolves its own sources.
    resolved?: EnvironmentConfig;
}

declare module 'fastify' {
    interface FastifyInstance {
        environment: EnvironmentConfig;
    }
}

export default fp<EnvironmentPluginOptions>(
    async function environmentPlugin(app, options) {
        // Reuse the constructor's snapshot instead of rereading sources during asynchronous plugin boot.
        app.decorate('environment', options.resolved ?? resolveEnvironment(options));
    },
    { name: PLUGIN_NAMES.ENVIRONMENT, fastify: SUPPORTED_FASTIFY_VERSIONS }
);
