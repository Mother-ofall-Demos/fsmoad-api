import path from 'node:path';

import { fastifyAutoload as AutoLoad } from '@fastify/autoload';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

export default fp(
    async function routesPlugin(app) {
        // Load route modules only after external infrastructure and application services are ready.
        await app.register(AutoLoad, {
            dir: path.join(import.meta.dirname, '../../plugins/routes'),
            maxDepth: 1,
            matchFilter: (path) => path.endsWith('.plugin.ts'),
            indexPattern: /^index\.plugin\.ts$/,
            // Modules declare their public URLs explicitly rather than inheriting directory prefixes.
            dirNameRoutePrefix: true,
        });
    },
    {
        name: PLUGIN_NAMES.ROUTES,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.DI, PLUGIN_NAMES.SWAGGER],
    }
);
