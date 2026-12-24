import sensible from '@fastify/sensible';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

export default fp(
    async function sensiblePlugin(app) {
        // Share typed HTTP errors and reply helpers across application routes and infrastructure plugins.
        await app.register(sensible);
    },
    { name: PLUGIN_NAMES.SENSIBLE, fastify: SUPPORTED_FASTIFY_VERSIONS }
);
