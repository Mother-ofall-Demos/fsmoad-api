import type { FastifyPluginAsync } from 'fastify';

import { adminOnlyHook } from '../../../../api/hooks/admin-only.hook.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import getFullSystemStorageRoute from '../../../../routes/admin/storage/get/storage.get.route.ts';
import getQuotaStorageRoute from '../../../../routes/admin/storage/quota/get/storage.quota.get.route.ts';
import getReservedStorageRoute from '../../../../routes/admin/storage/reserved/get/storage.reserved.get.route.ts';
import getUsedStorageRoute from '../../../../routes/admin/storage/used/get/storage.used.get.route.ts';

const storageAdminRoutes: FastifyPluginAsync = async (fastify) => {
    await fastify.register(getFullSystemStorageRoute);
    await fastify.register(getUsedStorageRoute);
    await fastify.register(getReservedStorageRoute);
    await fastify.register(getQuotaStorageRoute);
};

export const storageAdminRoutesPlugin = initializeAuthorizationPlugin(storageAdminRoutes, {
    onRequestHooks: [adminOnlyHook],
});
