import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../../api/shared/route-prefixes.ts';
import { uploadsAuthedRoutesPlugin } from './uploads.authed.plugin.ts';

const ROUTES_PREFIX = ROUTE_PREFIXES.UPLOADS;

const uploadsRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(uploadsAuthedRoutesPlugin, { prefix: ROUTES_PREFIX });
};

export default uploadsRoutesPlugin;
