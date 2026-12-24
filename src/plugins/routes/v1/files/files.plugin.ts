import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../../api/shared/route-prefixes.ts';
import { filesAuthedRoutesPlugin } from './files.authed.plugin.ts';

const ROUTES_PREFIX = ROUTE_PREFIXES.FILES;

const filesRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(filesAuthedRoutesPlugin, { prefix: ROUTES_PREFIX });
};

export default filesRoutesPlugin;
