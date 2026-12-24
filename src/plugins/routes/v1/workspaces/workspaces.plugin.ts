import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../../api/shared/route-prefixes.ts';
import { workspaceAuthedRoutesPlugin } from './workspaces.authed.plugin.ts';

const ROUTES_PREFIX = ROUTE_PREFIXES.WORKSPACES;

const workspaceRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(workspaceAuthedRoutesPlugin, { prefix: ROUTES_PREFIX });
};

export default workspaceRoutesPlugin;
