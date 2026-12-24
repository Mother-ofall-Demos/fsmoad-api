import type { FastifyPluginAsync } from 'fastify';

import { applicationOnlyHook } from '../../../../api/hooks/application-only.hook.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import getApplicationStorageRoute from '../../../../routes/storage/get/storage.get.route.ts';
import getApplicationQuotaStorageRoute from '../../../../routes/storage/quota/get/storage.quota.get.route.ts';
import getApplicationReservedStorageRoute from '../../../../routes/storage/reserved/get/storage.reserved.get.route.ts';
import getApplicationUsedStorageRoute from '../../../../routes/storage/used/get/storage.used.get.route.ts';

const storageAuthedRoutes: FastifyPluginAsync = async (fastify) => {
    await fastify.register(getApplicationStorageRoute);
    await fastify.register(getApplicationUsedStorageRoute);
    await fastify.register(getApplicationReservedStorageRoute);
    await fastify.register(getApplicationQuotaStorageRoute);
};

export const storageAuthedRoutesPlugin = initializeAuthorizationPlugin(storageAuthedRoutes, {
    onRequestHooks: [applicationOnlyHook],
});
