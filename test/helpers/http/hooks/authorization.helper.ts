import type { FastifyInstance, FastifyReply, FastifyRequest } from 'fastify';
import { vi } from 'vitest';

import { adminOnlyHook } from '../../../../src/api/hooks/admin-only.hook.ts';
import { applicationOnlyHook } from '../../../../src/api/hooks/application-only.hook.ts';
import { APPLICATION_ID_REQUEST_PROPERTY } from '../../../../src/domain/constants/application.constants.ts';
import { AUTHENTICATION_ADMIN_IDENTITY } from '../../../../src/domain/constants/authentication.constants.ts';

export function createAuthorizationHookFixture(
    hook: typeof adminOnlyHook,
    verifiedIdentity: string | null | undefined,
    claimedIdentity: string
) {
    const error = Object.assign(new Error('Forbidden'), { statusCode: 403 });
    const forbidden = vi.fn().mockReturnValue(error);
    const fastify = { httpErrors: { forbidden } } as unknown as FastifyInstance;
    const request = {
        [APPLICATION_ID_REQUEST_PROPERTY]: verifiedIdentity,
        headers: { applicationId: claimedIdentity },
        query: { applicationId: claimedIdentity },
        body: { applicationId: claimedIdentity },
    } as unknown as FastifyRequest;
    const reply = {} as FastifyReply;
    return { error, forbidden, invoke: () => hook.call(fastify, request, reply) };
}

export function createAdminOnlyFixture(applicationId: string | null | undefined) {
    return createAuthorizationHookFixture(
        adminOnlyHook,
        applicationId,
        AUTHENTICATION_ADMIN_IDENTITY
    );
}

export function createApplicationOnlyFixture(verifiedIdentity: string, claimedIdentity: string) {
    return createAuthorizationHookFixture(applicationOnlyHook, verifiedIdentity, claimedIdentity);
}
