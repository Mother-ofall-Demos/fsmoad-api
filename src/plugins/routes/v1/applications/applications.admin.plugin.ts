import type { FastifyPluginAsync } from 'fastify';

import { adminOnlyHook } from '../../../../api/hooks/admin-only.hook.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import deleteApplicationByIdRoute from '../../../../routes/admin/applications/by-id/delete/applications.by-id.delete.route.ts';
import getApplicationByIdRoute from '../../../../routes/admin/applications/by-id/get/applications.by-id.get.route.ts';
import updateApplicationByIdRoute from '../../../../routes/admin/applications/by-id/patch/applications.by-id.patch.route.ts';
import changeApplicationQuotaByIdRoute from '../../../../routes/admin/applications/by-id/patch-quota/applications.by-id.patch-quota.route.ts';
import updateApplicationStatusByIdRoute from '../../../../routes/admin/applications/by-id/patch-status/applications.by-id.patch-status.route.ts';
import getApplicationStorageByIdRoute from '../../../../routes/admin/applications/by-id/storage/get/applications.by-id.storage.get.route.ts';
import getApplicationQuotaStorageByIdRoute from '../../../../routes/admin/applications/by-id/storage/quota/get/applications.by-id.storage.quota.get.route.ts';
import getApplicationReservedStorageByIdRoute from '../../../../routes/admin/applications/by-id/storage/reserved/get/applications.by-id.storage.reserved.get.route.ts';
import getApplicationUsedStorageByIdRoute from '../../../../routes/admin/applications/by-id/storage/used/get/applications.by-id.storage.used.get.route.ts';
import deleteApplicationTokenByIdForApplicationByIdRoute from '../../../../routes/admin/applications/by-id/tokens/by-id/delete/applications.by-id.tokens.by-id.delete.route.ts';
import getApplicationTokenByIdForApplicationByIdRoute from '../../../../routes/admin/applications/by-id/tokens/by-id/get/applications.by-id.tokens.by-id.get.route.ts';
import updateApplicationTokenByIdForApplicationByIdRoute from '../../../../routes/admin/applications/by-id/tokens/by-id/patch/applications.by-id.tokens.by-id.patch.route.ts';
import revokeApplicationTokenByIdForApplicationByIdRoute from '../../../../routes/admin/applications/by-id/tokens/by-id/patch-revoke/applications.by-id.tokens.by-id.patch-revoke.route.ts';
import getAllApplicationTokensForApplicationByIdRoute from '../../../../routes/admin/applications/by-id/tokens/get/applications.by-id.tokens.get.route.ts';
import createNewApplicationTokenByApplicationIdRoute from '../../../../routes/admin/applications/by-id/tokens/post/applications.by-id.tokens.post.route.ts';
import getAllApplicationsRoute from '../../../../routes/admin/applications/get/applications.get.route.ts';
import createNewApplicationRoute from '../../../../routes/admin/applications/post/applications.post.route.ts';
import getAllApplicationTokensRoute from '../../../../routes/admin/applications/tokens/get/applications.tokens.get.route.ts';

const applicationAdminRoutes: FastifyPluginAsync = async (fastify) => {
    await fastify.register(createNewApplicationRoute);
    await fastify.register(getAllApplicationsRoute);
    await fastify.register(getApplicationByIdRoute);
    await fastify.register(deleteApplicationByIdRoute);
    await fastify.register(updateApplicationByIdRoute);
    await fastify.register(changeApplicationQuotaByIdRoute);
    await fastify.register(updateApplicationStatusByIdRoute);

    // application tokens
    await fastify.register(getAllApplicationTokensRoute);
    await fastify.register(createNewApplicationTokenByApplicationIdRoute);
    await fastify.register(getAllApplicationTokensForApplicationByIdRoute);
    await fastify.register(getApplicationTokenByIdForApplicationByIdRoute);
    await fastify.register(updateApplicationTokenByIdForApplicationByIdRoute);
    await fastify.register(deleteApplicationTokenByIdForApplicationByIdRoute);
    await fastify.register(revokeApplicationTokenByIdForApplicationByIdRoute);

    // storage
    await fastify.register(getApplicationStorageByIdRoute);
    await fastify.register(getApplicationUsedStorageByIdRoute);
    await fastify.register(getApplicationReservedStorageByIdRoute);
    await fastify.register(getApplicationQuotaStorageByIdRoute);
};

export const applicationAdminRoutesPlugin = initializeAuthorizationPlugin(applicationAdminRoutes, {
    onRequestHooks: [adminOnlyHook],
});
