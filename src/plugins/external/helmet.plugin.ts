import helmet from '@fastify/helmet';
import fp from 'fastify-plugin';

import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';

export default fp(
    async function helmetPlugin(app) {
        await app.register(helmet, {
            // Files must remain embeddable by other sites; retain Helmet's other default protections.
            crossOriginResourcePolicy: { policy: 'cross-origin' },
            // Do not require every consuming page to opt into cross-origin isolation.
            crossOriginEmbedderPolicy: false,
            // Local HTTP documentation must not be upgraded to HTTPS by the browser's CSP.
            contentSecurityPolicy: {
                directives: {
                    upgradeInsecureRequests: app.environment.NODE_ENV === 'production' ? [] : null,
                },
            },
            strictTransportSecurity: app.environment.NODE_ENV === 'production',
        });
    },
    {
        name: PLUGIN_NAMES.HELMET,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT],
    }
);
