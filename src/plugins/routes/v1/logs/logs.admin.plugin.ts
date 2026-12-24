import type { FastifyPluginAsync } from 'fastify';

import { adminOnlyHook } from '../../../../api/hooks/admin-only.hook.ts';
import { initializeAuthorizationPlugin } from '../../../../api/plugins/authorization.plugin.ts';
import getRequestLogByIdRoute from '../../../../routes/admin/logs/requests/by-id/get/logs.requests.by-id.get.route.ts';
import getAllRequestLogsRoute from '../../../../routes/admin/logs/requests/get/logs.requests.get.route.ts';
import getRequestLogStatisticsRoute from '../../../../routes/admin/logs/requests/statistics/get/logs.requests.statistics.get.route.ts';
import getResponseLogByIdRoute from '../../../../routes/admin/logs/responses/by-id/get/logs.responses.by-id.get.route.ts';
import getAllResponseLogsRoute from '../../../../routes/admin/logs/responses/get/logs.responses.get.route.ts';
import getResponseLogStatisticsRoute from '../../../../routes/admin/logs/responses/statistics/get/logs.responses.statistics.get.route.ts';
import getLogStatisticsRoute from '../../../../routes/admin/logs/statistics/get/logs.statistics.get.route.ts';

const logsAdminRoutes: FastifyPluginAsync = async (fastify) => {
    await fastify.register(getLogStatisticsRoute);
    await fastify.register(getAllRequestLogsRoute);
    await fastify.register(getRequestLogStatisticsRoute);
    await fastify.register(getAllResponseLogsRoute);
    await fastify.register(getResponseLogStatisticsRoute);
    await fastify.register(getRequestLogByIdRoute);
    await fastify.register(getResponseLogByIdRoute);
};

export const logsAdminRoutesPlugin = initializeAuthorizationPlugin(logsAdminRoutes, {
    onRequestHooks: [adminOnlyHook],
});
