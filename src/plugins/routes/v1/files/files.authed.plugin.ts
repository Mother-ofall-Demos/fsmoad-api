import type { FastifyPluginAsync } from 'fastify';

import { applicationOnlyHook } from '../../../../api/hooks/application-only.hook.ts';
import { registerSimpleUploadParser } from '../../../../api/parsers/simple-upload.parser.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import getFileByIdContentRoute from '../../../../routes/files/by-id/content/get/files.by-id.content.get.route.ts';
import headFileByIdContentRoute from '../../../../routes/files/by-id/content/head/files.by-id.content.head.route.ts';
import deleteFileByIdRoute from '../../../../routes/files/by-id/delete/files.by-id.delete.route.ts';
import getFileByIdRoute from '../../../../routes/files/by-id/get/files.by-id.get.route.ts';
import updateFileByIdRoute from '../../../../routes/files/by-id/patch/files.by-id.patch.route.ts';
import restoreSoftDeletedFileByIdRoute from '../../../../routes/files/by-id/restore/post/files.by-id.restore.post.route.ts';
import updateFileWorkspaceRoute from '../../../../routes/files/by-id/workspace/patch/files.by-id.workspace.patch.route.ts';
import getAllApplicationFilesRoute from '../../../../routes/files/get/files.get.route.ts';
import uploadSimpleFileRoute from '../../../../routes/files/post/files.post.route.ts';
import getFileContentByWorkspaceIdRoute from '../../../../routes/files/workspaces/by-id/get/files.workspace.by-id.get.route.ts';
import getFileContentByWorkspacePathRoute from '../../../../routes/files/workspaces/path/get/files.workspace.path.get.route.ts';
import getFileContentByWorkspaceSlugRoute from '../../../../routes/files/workspaces/slug/get/files.workspace.slug.get.route.ts';

const filesAuthedRoutes: FastifyPluginAsync = async (fastify) => {
    registerSimpleUploadParser(fastify);

    await fastify.register(uploadSimpleFileRoute);
    await fastify.register(getAllApplicationFilesRoute);
    await fastify.register(getFileByIdRoute);
    await fastify.register(getFileByIdContentRoute);
    await fastify.register(getFileContentByWorkspaceIdRoute);
    await fastify.register(getFileContentByWorkspacePathRoute);
    await fastify.register(getFileContentByWorkspaceSlugRoute);
    await fastify.register(headFileByIdContentRoute);
    await fastify.register(updateFileByIdRoute);
    await fastify.register(deleteFileByIdRoute);
    await fastify.register(updateFileWorkspaceRoute);
    await fastify.register(restoreSoftDeletedFileByIdRoute);
};

export const filesAuthedRoutesPlugin = initializeAuthorizationPlugin(filesAuthedRoutes, {
    onRequestHooks: [applicationOnlyHook],
});
