import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../api/shared/route-prefixes.ts';
import getLiveHealthRoute from '../../../routes/health/live/get/health.live.get.route.ts';
import getReadyHealthRoute from '../../../routes/health/ready/get/health.ready.get.route.ts';

export const autoPrefix = ROUTE_PREFIXES.HEALTH;

const healthRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(getLiveHealthRoute);
    await fastify.register(getReadyHealthRoute);
};

export default healthRoutesPlugin;
