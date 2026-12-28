import { Readable } from 'node:stream';

import { describe, expect, test } from 'vitest';

import { HTTP_METHODS } from '../../../domain/types/auditing/http-method.type.ts';
import { type RequestAuditContext, RequestAuditDecision } from './request-audit-decision.ts';

const context: RequestAuditContext = {
    requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0401',
    applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
    method: 'patch',
    is404: false,
    routePattern: '/v1/workspaces/:workspaceId',
    action: 'Update a workspace',
};

describe('RequestAuditDecision', () => {
    test('retains only allowlisted operational fields', () => {
        // ARRANGE
        // ACT
        const actual = RequestAuditDecision.fromRequest({
            ...context,
            params: { workspaceId: context.applicationId, secret: 'credential', fileId: 'invalid' },
            query: { page: '1', token: 'credential' },
        });

        // ASSERT
        expect(actual).toEqual({
            requestId: context.requestId,
            applicationId: context.applicationId,
            method: 'PATCH',
            action: context.action,
            endpoint: context.routePattern,
            details: {
                actualEndpoint: context.routePattern,
                pathParams: { workspaceId: context.applicationId },
                queryParams: { page: '1' },
                body: null,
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

    test.each([
        { is404: true },
        { routePattern: undefined },
        { routePattern: '/' + 'x'.repeat(256) },
    ])('uses a fixed endpoint for unmatched or oversized paths (%j)', (overrides) => {
        // ARRANGE
        // ACT
        const actual = RequestAuditDecision.fromRequest({
            ...context,
            ...overrides,
            action: undefined,
        });

        // ASSERT
        expect(actual).toMatchObject({
            endpoint: '*',
            action: 'PATCH *',
        });
    });

    test('retains the request when metadata cannot be normalized', () => {
        // ARRANGE
        const body = Object.defineProperty({}, 'broken', {
            enumerable: true,
            get() {
                throw new Error('Invalid metadata');
            },
        });
        // ACT
        const actual = RequestAuditDecision.fromRequest({ ...context, params: body });

        // ASSERT
        expect(actual).toMatchObject({
            details: { pathParams: null },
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
        });

        // ASSERT
        expect(actual).toMatchObject({
            details: { pathParams: null, queryParams: null, body: null },
        });
    });

    test('drops invalid and oversized parameters without reading private fields', () => {
        // ARRANGE
        const parameters = { fileId: 'x'.repeat(1000), workspaceId: 'invalid' };
        const query = { page: '1'.repeat(1000), limit: '50', search: 'private' };

        // ACT
        const actual = RequestAuditDecision.fromRequest({ ...context, params: parameters, query });

        // ASSERT
        expect(actual.details).toEqual({
            actualEndpoint: context.routePattern,
            pathParams: null,
            queryParams: { limit: '50' },
            body: null,
        });
    });
});
