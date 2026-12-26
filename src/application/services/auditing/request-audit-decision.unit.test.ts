import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { HTTP_METHODS } from '../../../domain/types/auditing/http-method.type.ts';
import { type RequestAuditContext, RequestAuditDecision } from './request-audit-decision.ts';

const context: RequestAuditContext = {
    requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0401',
    applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
    method: 'patch',
    url: '/v1/workspaces/workspace-id?token=credential',
    is404: false,
    routePattern: '/v1/workspaces/:workspaceId',
    action: 'Update a workspace',
};
const credential = 'sensitive-test-value';

describe('RequestAuditDecision', () => {
    test('uses the verified owner, route action and query-free path with redacted metadata', () => {
        // ARRANGE
        // ACT
        const actual = RequestAuditDecision.fromRequest({
            ...context,
            params: { workspaceId: 'workspace-id', secret: 'credential' },
            query: { page: '1', token: 'credential' },
            body: { title: 'Documents', nested: [{ password: credential }] },
        });

        // ASSERT
        expect(actual).toEqual({
            requestId: context.requestId,
            applicationId: context.applicationId,
            method: 'PATCH',
            action: context.action,
            endpoint: context.routePattern,
            details: {
                actualEndpoint: '/v1/workspaces/workspace-id',
                pathParams: { workspaceId: 'workspace-id', secret: '[REDACTED]' },
                queryParams: { page: '1', token: '[REDACTED]' },
                body: { title: 'Documents', nested: [{ password: '[REDACTED]' }] },
            },
        });
    });

    test.each(Object.values(HTTP_METHODS))('includes authenticated %s requests', (method) => {
        // ARRANGE
        // ACT
        const actual = RequestAuditDecision.fromRequest({ ...context, method });

        // ASSERT
        expect(actual).toMatchObject({ method });
    });

    test.each([undefined, null, '', 'admin', 'invalid'])(
        'records identity %j without an application owner',
        (applicationId) => {
            // ARRANGE
            // ACT
            const actual = RequestAuditDecision.fromRequest({ ...context, applicationId });

            // ASSERT
            expect(actual).toMatchObject({
                applicationId: null,
                requestId: context.requestId,
            });
        }
    );

    test.each([{ is404: true }, { routePattern: undefined }])(
        'uses the actual path when no route matches (%j)',
        (overrides) => {
            // ARRANGE
            // ACT
            const actual = RequestAuditDecision.fromRequest({
                ...context,
                ...overrides,
                action: undefined,
            });

            // ASSERT
            expect(actual).toMatchObject({
                endpoint: '/v1/workspaces/workspace-id',
                action: 'PATCH /v1/workspaces/workspace-id',
            });
        }
    );

    test('retains the request when metadata cannot be normalized', () => {
        // ARRANGE
        const body = Object.defineProperty({}, 'broken', {
            enumerable: true,
            get() {
                throw new Error('Invalid metadata');
            },
        });
        // ACT
        const actual = RequestAuditDecision.fromRequest({ ...context, body });

        // ASSERT
        expect(actual).toMatchObject({
            details: { body: null },
        });
    });

    test.each([undefined, '', '   '])(
        'falls back to the method and route for action %j',
        (action) => {
            // ARRANGE
            // ACT
            const actual = RequestAuditDecision.fromRequest({ ...context, action });

            // ASSERT
            expect(actual).toMatchObject({
                action: 'PATCH /v1/workspaces/:workspaceId',
            });
        }
    );

    test.each([
        undefined,
        null,
        {},
        Buffer.from('file contents'),
        { buffer: Buffer.from('file contents') },
        Readable.from(['file contents']),
        1n,
    ])('normalizes empty or non-JSON metadata to null (%s)', (value) => {
        // ARRANGE
        // ACT
        const actual = RequestAuditDecision.fromRequest({
            ...context,
            params: value,
            query: value,
            body: value,
        });

        // ASSERT
        expect(actual).toMatchObject({
            details: { pathParams: null, queryParams: null, body: null },
        });
    });

    test.each([[], [1, null], false, 0, 'text'])('preserves JSON metadata %j', (body) => {
        // ARRANGE
        // ACT
        const actual = RequestAuditDecision.fromRequest({ ...context, body });

        // ASSERT
        expect(actual).toMatchObject({
            details: { body },
        });
    });
});
