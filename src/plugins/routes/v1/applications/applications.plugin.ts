import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../../api/shared/route-prefixes.ts';
import { applicationAdminRoutesPlugin } from './applications.admin.plugin.ts';

const ROUTES_PREFIX = ROUTE_PREFIXES.APPLICATIONS;

const applicationRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    // register the admin application routes here
    await fastify.register(applicationAdminRoutesPlugin, {
        prefix: [ROUTE_PREFIXES.ADMIN, ROUTES_PREFIX].join(''),
    });
};

export default applicationRoutesPlugin;
