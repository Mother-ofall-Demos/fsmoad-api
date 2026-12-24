import type { onRequestAsyncHookHandler } from 'fastify';

import { APPLICATION_ID_REQUEST_PROPERTY } from '../../domain/constants/application.constants.ts';
import { AUTHENTICATION_ADMIN_IDENTITY } from '../../domain/constants/authentication.constants.ts';

/** Run after authentication through initializeAuthorizationPlugin's onRequestHooks. */
export const adminOnlyHook: onRequestAsyncHookHandler = async function adminOnlyHook(request) {
    if (request[APPLICATION_ID_REQUEST_PROPERTY] !== AUTHENTICATION_ADMIN_IDENTITY) {
        throw this.httpErrors.forbidden();
    }
};
