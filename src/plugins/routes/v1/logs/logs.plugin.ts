import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../../api/shared/route-prefixes.ts';
import { logsAdminRoutesPlugin } from './logs.admin.plugin.ts';

const logsRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(logsAdminRoutesPlugin, {
        prefix: [ROUTE_PREFIXES.ADMIN, ROUTE_PREFIXES.LOGS].join(''),
    });
};

export default logsRoutesPlugin;
