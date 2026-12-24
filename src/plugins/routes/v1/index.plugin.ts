import type { FastifyPluginAsync } from 'fastify';

import { API_V1 } from '../../../domain/constants/api.constants.ts';
import indexRoute from '../../../routes/index/index.get.route.ts';
import applicationRoutesPlugin from './applications/applications.plugin.ts';
import filesRoutesPlugin from './files/files.plugin.ts';
import logsRoutesPlugin from './logs/logs.plugin.ts';
import storageRoutesPlugin from './storage/storage.plugin.ts';
import uploadsRoutesPlugin from './uploads/uploads.plugin.ts';
import workspaceRoutesPlugin from './workspaces/workspaces.plugin.ts';

export const autoPrefix = `/${API_V1}`;

const v1RoutesPlugin: FastifyPluginAsync = async (fastify) => {
    await fastify.register(indexRoute);

    await fastify.register(applicationRoutesPlugin);
    await fastify.register(logsRoutesPlugin);
    await fastify.register(storageRoutesPlugin);
    await fastify.register(workspaceRoutesPlugin);
    await fastify.register(filesRoutesPlugin);
    await fastify.register(uploadsRoutesPlugin);
};

export default v1RoutesPlugin;
