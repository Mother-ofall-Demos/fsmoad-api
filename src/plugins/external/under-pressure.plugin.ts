import underPressure from '@fastify/under-pressure';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

export default fp(
    async function underPressurePlugin(app) {
        // Reject new work with 503/Retry-After when the process cannot keep up with incoming requests.
        await app.register(underPressure, {
            maxEventLoopDelay: app.environment.UNDER_PRESSURE_MAX_EVENT_LOOP_DELAY,
            maxEventLoopUtilization: app.environment.UNDER_PRESSURE_MAX_EVENT_LOOP_UTILIZATION,
            eventLoopUtilizationMode: 'interval',
            maxHeapUsedBytes: app.environment.UNDER_PRESSURE_MAX_HEAP_BYTES,
            maxRssBytes: app.environment.UNDER_PRESSURE_MAX_RSS_BYTES,
            retryAfter: app.environment.UNDER_PRESSURE_RETRY_AFTER,
            // Application health routes provide their own liveness and readiness responses.
            exposeStatusRoute: false,
        });
    },
    {
        name: PLUGIN_NAMES.UNDER_PRESSURE,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT],
    }
);
