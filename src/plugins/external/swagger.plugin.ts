import swagger from '@fastify/swagger';
import swaggerUi from '@fastify/swagger-ui';
import fp from 'fastify-plugin';
import { fastifyZodOpenApiPlugin, fastifyZodOpenApiTransformers } from 'fastify-zod-openapi';

import packageJson from '../../../package.json' with { type: 'json' };
import { TOKEN_AUTHENTICATION_SECURITY_SCHEMES } from '../../api/plugins/authorization.plugin.ts';
import { SUPPORTED_FASTIFY_VERSIONS } from '../../api/shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../../api/shared/plugin-names.ts';
import { ROUTE_SWAGGER_TAGS } from '../../api/shared/route-prefixes.ts';
import { apiErrorSchema } from '../../schemas/error.schema.ts';

export default fp(
    async function swaggerPlugin(app) {
        // Attach Zod's schema registry before Swagger observes routes from either autoload pass.
        await app.register(fastifyZodOpenApiPlugin);
        // Register the generator before routes so future API schemas appear in the specification.
        await app.register(swagger, {
            openapi: {
                openapi: '3.1.0',
                info: {
                    title: app.environment.APPLICATION_NAME,
                    version: packageJson.version,
                    description: 'File storage and delivery API.',
                },
                components: {
                    securitySchemes: {
                        [TOKEN_AUTHENTICATION_SECURITY_SCHEMES.application]: {
                            type: 'http',
                            scheme: 'bearer',
                            description:
                                'Application token for application endpoints. Enter the token value without the Bearer prefix.',
                        },
                        [TOKEN_AUTHENTICATION_SECURITY_SCHEMES.admin]: {
                            type: 'http',
                            scheme: 'bearer',
                            description:
                                'Administrator authentication token (ADMIN_AUTH_TOKEN) for admin endpoints. Enter the token value without the Bearer prefix.',
                        },
                    },
                },
                tags: ROUTE_SWAGGER_TAGS,
            },
            // Generate OpenAPI directly from Zod, including shared schemas and their component references.
            ...fastifyZodOpenApiTransformers,
            transform(input) {
                const schema = input.schema;
                if (!schema?.response) return fastifyZodOpenApiTransformers.transform(input);
                const transformed = fastifyZodOpenApiTransformers.transform({
                    ...input,
                    schema: {
                        ...schema,
                        response: {
                            ...(schema.response as Record<number, unknown>),
                            429: {
                                description:
                                    'Request limit reached. Wait for Retry-After seconds before retrying.',
                                headers: {
                                    'Retry-After': {
                                        type: 'integer',
                                        minimum: 1,
                                        description: 'Seconds until the next attempt.',
                                    },
                                },
                                content: { 'application/json': { schema: apiErrorSchema } },
                            },
                        },
                    },
                });
                // The Zod transformer drops headers from responses without content.
                for (const [statusCode, response] of Object.entries(input.schema?.response ?? {})) {
                    const transformedResponse = (
                        transformed.schema?.response as Record<string, unknown> | undefined
                    )?.[statusCode];
                    if (
                        response &&
                        typeof response === 'object' &&
                        'headers' in response &&
                        !('content' in response) &&
                        transformedResponse &&
                        typeof transformedResponse === 'object'
                    ) {
                        Object.assign(transformedResponse, { headers: response.headers });
                    }
                }
                const authentication = input.route.config?.tokenAuthentication;
                if (authentication) {
                    transformed.schema = {
                        ...transformed.schema,
                        security: [{ [TOKEN_AUTHENTICATION_SECURITY_SCHEMES[authentication]]: [] }],
                    };
                }
                return transformed;
            },
        });

        // Keep interactive docs and the HTTP specification opt-in, including in production.
        if (app.environment.SWAGGER_ENABLED) {
            await app.register(swaggerUi, {
                routePrefix: app.environment.SWAGGER_ROUTE_PREFIX,
                theme: { title: app.environment.APPLICATION_NAME },
                logo: {
                    type: 'image/svg+xml',
                    content: `<svg xmlns="http://www.w3.org/2000/svg" width="340" height="40" viewBox="0 0 340 40">
                        <text x="0" y="28" fill="#fff" font-family="Arial, sans-serif" font-size="24" font-weight="700">FSMOAD Api (Files API)</text>
                    </svg>`,
                },
                staticCSP: true,
                transformStaticCSP: (header) =>
                    app.environment.NODE_ENV === 'production'
                        ? header
                        : header.replace('upgrade-insecure-requests;', ''),
                uiConfig: { persistAuthorization: false, validatorUrl: null },
            });
        }
    },
    {
        name: PLUGIN_NAMES.SWAGGER,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.ENVIRONMENT, PLUGIN_NAMES.HELMET],
    }
);
