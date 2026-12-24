import type { FastifyPluginAsync } from 'fastify';

import { applicationOnlyHook } from '../../../../api/hooks/application-only.hook.ts';
import { registerFilePartUploadParser } from '../../../../api/parsers/file-part-upload.parser.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import completeUploadSessionRoute from '../../../../routes/uploads/by-id/complete/post/uploads.by-id.complete.post.route.ts';
import cancelUploadSessionRoute from '../../../../routes/uploads/by-id/delete/uploads.by-id.delete.route.ts';
import getUploadMetadataByIdSessionRoute from '../../../../routes/uploads/by-id/get/uploads.by-id.get.route.ts';
import headUploadCommittedOffsetRoute from '../../../../routes/uploads/by-id/head/uploads.by-id.head.route.ts';
import getUploadPartContentRoute from '../../../../routes/uploads/by-id/parts/get/uploads.by-id.parts.get.route.ts';
import uploadSessionPartRoute from '../../../../routes/uploads/by-id/parts/put/uploads.by-id.parts.put.route.ts';
import patchUploadSessionRoute from '../../../../routes/uploads/by-id/patch/uploads.by-id.patch.route.ts';
import getAllApplicationUploadSessionsRoutes from '../../../../routes/uploads/get/uploads.get.route.ts';
import createUploadSessionRoute from '../../../../routes/uploads/post/uploads.post.route.ts';

const uploadsAuthedRoutes: FastifyPluginAsync = async (fastify) => {
    registerFilePartUploadParser(fastify);

    await fastify.register(createUploadSessionRoute);
    await fastify.register(getAllApplicationUploadSessionsRoutes);
    await fastify.register(getUploadMetadataByIdSessionRoute);
    await fastify.register(headUploadCommittedOffsetRoute);
    await fastify.register(getUploadPartContentRoute);
    await fastify.register(uploadSessionPartRoute);
    await fastify.register(patchUploadSessionRoute);
    await fastify.register(completeUploadSessionRoute);
    await fastify.register(cancelUploadSessionRoute);
};

export const uploadsAuthedRoutesPlugin = initializeAuthorizationPlugin(uploadsAuthedRoutes, {
    onRequestHooks: [applicationOnlyHook],
});
