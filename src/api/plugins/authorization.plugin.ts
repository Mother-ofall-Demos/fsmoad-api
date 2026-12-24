import { createHash, timingSafeEqual } from 'node:crypto';

import type {
    FastifyPluginAsync,
    FastifyPluginOptions,
    onRequestAsyncHookHandler,
    onRequestHookHandler,
} from 'fastify';
import fp from 'fastify-plugin';

import { APPLICATION_ID_REQUEST_PROPERTY } from '../../domain/constants/application.constants.ts';
import { APPLICATION_TOKEN_KEY_HASH_ALGORITHM } from '../../domain/constants/application-token.constants.ts';
import {
    APPLICATION_TOKEN_AUTHENTICATION_HEADER,
    AUTHENTICATION_ADMIN_IDENTITY,
    AUTHENTICATION_BEARER_SCHEME,
} from '../../domain/constants/authentication.constants.ts';
import { adminOnlyHook } from '../hooks/admin-only.hook.ts';
import { SUPPORTED_FASTIFY_VERSIONS } from '../shared/fastify-versions.ts';
import { PLUGIN_NAMES } from '../shared/plugin-names.ts';

declare module 'fastify' {
    interface FastifyContextConfig {
        /** Set by the authentication scope so OpenAPI advertises the enforced token requirement. */
        tokenAuthentication?: 'application' | 'admin';
    }

    interface FastifyRequest {
        /** Verified application UUID or 'admin'; absent on public routes. */
        [APPLICATION_ID_REQUEST_PROPERTY]?: string | null;
    }
}

export const TOKEN_AUTHENTICATION_SECURITY_SCHEMES = {
    application: 'applicationToken',
    admin: 'adminToken',
} as const;

export interface AuthorizationPluginOptions {
    onRequestHooks?: readonly (onRequestHookHandler | onRequestAsyncHookHandler)[];
}

const BEARER_TOKEN_PATTERN = new RegExp(
    String.raw`^${AUTHENTICATION_BEARER_SCHEME} +([\w.~+/-]+=*)$`,
    'i'
);

/** Register inside a private route context so the hook is inherited by its routes. */
export const authorizationPlugin = fp(
    async function authorizationPlugin(fastify) {
        // require token authentication for all routes within this plugin context
        fastify.addHook('onRoute', (route) => {
            route.config = {
                ...route.config,
                tokenAuthentication: route.config?.tokenAuthentication ?? 'application',
            };
        });

        // decorate request with application id or 'admin' value for ADMIN access
        fastify.decorateRequest(APPLICATION_ID_REQUEST_PROPERTY, null);

        // create hash for admin authentication token (taken from the environment)
        const adminDigest = createHash(APPLICATION_TOKEN_KEY_HASH_ALGORITHM)
            .update(fastify.environment.ADMIN_AUTH_TOKEN)
            .digest();

        // add authentication hook for verifying application tokens
        // and auth access
        //
        // accepts Bearer credentials from either authentication header
        fastify.addHook('onRequest', async (request, reply) => {
            // get authorization and custom header tokens from the request headers
            const authorization = request.headers.authorization;
            const authentication = request.headers[APPLICATION_TOKEN_AUTHENTICATION_HEADER];

            // Parse one Bearer credential; supplying both headers is ambiguous.
            const hasBothHeaders = authorization !== undefined && authentication !== undefined;
            const credentials = authorization ?? authentication;
            const token =
                !hasBothHeaders && typeof credentials === 'string'
                    ? BEARER_TOKEN_PATTERN.exec(credentials)?.[1]
                    : undefined;

            let applicationId: string | null = null;
            if (token) {
                // Fixed-length digests keep admin comparison timing safe for arbitrary token lengths.
                const digest = createHash(APPLICATION_TOKEN_KEY_HASH_ALGORITHM)
                    .update(token)
                    .digest();
                applicationId = timingSafeEqual(digest, adminDigest)
                    ? AUTHENTICATION_ADMIN_IDENTITY
                    : await request.diScope.cradle.authenticateApplicationTokenService.execute(
                          token
                      );
            }
            if (applicationId === null) {
                reply.header('WWW-Authenticate', AUTHENTICATION_BEARER_SCHEME);
                throw fastify.httpErrors.unauthorized();
            }

            request[APPLICATION_ID_REQUEST_PROPERTY] = applicationId;
        });
    },
    {
        name: PLUGIN_NAMES.AUTHORIZATION,
        fastify: SUPPORTED_FASTIFY_VERSIONS,
        dependencies: [PLUGIN_NAMES.DI, PLUGIN_NAMES.ENVIRONMENT, PLUGIN_NAMES.SENSIBLE],
    }
);

/** Auth runs first, followed by the supplied hooks in order, within this route group only. */
export function initializeAuthorizationPlugin<Options extends FastifyPluginOptions>(
    routes: FastifyPluginAsync<Options>,
    { onRequestHooks = [] }: AuthorizationPluginOptions = {}
): FastifyPluginAsync<Options> {
    return async function authorizedRoutes(fastify, options) {
        await fastify.register(authorizationPlugin);

        if (onRequestHooks.includes(adminOnlyHook)) {
            fastify.addHook('onRoute', (route) => {
                route.config = { ...route.config, tokenAuthentication: 'admin' };
            });
        }

        for (const hook of onRequestHooks) {
            fastify.addHook('onRequest', hook);
        }

        // The wrapper's context already applies the caller's registration prefix.
        await fastify.register(routes, { ...options, prefix: undefined });
    };
}
