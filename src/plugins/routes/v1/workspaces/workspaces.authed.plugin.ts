import type { FastifyPluginAsync } from 'fastify';

import { applicationOnlyHook } from '../../../../api/hooks/application-only.hook.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import deleteWorkspaceByIdRoute from '../../../../routes/workspaces/by-id/delete/workspaces.by-id.delete.route.ts';
import getWorkspaceByIdRoute from '../../../../routes/workspaces/by-id/get/workspaces.by-id.get.route.ts';
import updateWorkspaceNameRoute from '../../../../routes/workspaces/by-id/patch-name/workspaces.by-id.patch-name.route.ts';
import updateWorkspaceSlugRoute from '../../../../routes/workspaces/by-id/patch-slug/workspaces.by-id.patch-slug.route.ts';
import updateWorkspaceByIdRoute from '../../../../routes/workspaces/by-id/put/workspaces.by-id.put.route.ts';
import getAllWorkspacesRoute from '../../../../routes/workspaces/get/workspaces.get.route.ts';
import getWorkspaceNameExistsRoute from '../../../../routes/workspaces/name-exists/workspaces.name-exists.route.ts';
import createWorkspaceRoute from '../../../../routes/workspaces/post/workspaces.post.route.ts';
import getWorkspaceSlugExistsRoute from '../../../../routes/workspaces/slug-exists/workspaces.slug-exists.route.ts';

const workspaceAuthedRoutes: FastifyPluginAsync = async (fastify) => {
    await fastify.register(getAllWorkspacesRoute);
    await fastify.register(getWorkspaceByIdRoute);
    await fastify.register(deleteWorkspaceByIdRoute);
    await fastify.register(updateWorkspaceNameRoute);
    await fastify.register(updateWorkspaceSlugRoute);
    await fastify.register(getWorkspaceSlugExistsRoute);
    await fastify.register(getWorkspaceNameExistsRoute);
    await fastify.register(updateWorkspaceByIdRoute);
    await fastify.register(createWorkspaceRoute);
};

export const workspaceAuthedRoutesPlugin = initializeAuthorizationPlugin(workspaceAuthedRoutes, {
    onRequestHooks: [applicationOnlyHook],
});
