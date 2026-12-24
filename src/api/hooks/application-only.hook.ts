import type { onRequestAsyncHookHandler } from 'fastify';

import { APPLICATION_ID_REQUEST_PROPERTY } from '../../domain/constants/application.constants.ts';
import { AUTHENTICATION_ADMIN_IDENTITY } from '../../domain/constants/authentication.constants.ts';

export const applicationOnlyHook: onRequestAsyncHookHandler = async function applicationOnlyHook(
    request
) {
    if (request[APPLICATION_ID_REQUEST_PROPERTY] === AUTHENTICATION_ADMIN_IDENTITY) {
        throw this.httpErrors.forbidden(
            'Admin identity is not allowed for this operation. No application identified for this request.'
        );
    }
};
