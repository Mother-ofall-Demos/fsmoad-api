import type { FastifyPluginAsync } from 'fastify';

import { ROUTE_PREFIXES } from '../../../../api/shared/route-prefixes.ts';
import { storageAdminRoutesPlugin } from './storage.admin.plugin.ts';
import { storageAuthedRoutesPlugin } from './storage.authed.plugin.ts';

const ROUTES_PREFIX = ROUTE_PREFIXES.STORAGE;

const storageRoutesPlugin: FastifyPluginAsync = async (fastify) => {
    // register application authed routes
    await fastify.register(storageAuthedRoutesPlugin, {
        prefix: ROUTES_PREFIX,
    });

    // register the admin storage routes here
    await fastify.register(storageAdminRoutesPlugin, {
        prefix: [ROUTE_PREFIXES.ADMIN, ROUTES_PREFIX].join(''),
    });
};

export default storageRoutesPlugin;
