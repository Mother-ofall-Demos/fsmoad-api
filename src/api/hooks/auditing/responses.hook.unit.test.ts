import { describe, expect, test } from 'vitest';

import {
    applicationId,
    createAuditResponsesFixture,
    fileId,
    workspaceId,
} from '../../../../test/helpers/http/hooks/audit-responses.helper.ts';
import { EXCLUDED_ENDPOINTS } from './log-decision.ts';

describe('auditResponses', () => {
    test.each(EXCLUDED_ENDPOINTS)('skips excluded route %s', async (routePattern) => {
        // ARRANGE
        const { invoke, persist } = createAuditResponsesFixture({
            method: 'GET',
            url: `${routePattern.replaceAll(/:\w+/g, 'log-id')}?limit=1`,
            routePattern,
        });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).not.toHaveBeenCalled();
    });

    test('audits a completed HEAD with the declared length preserved exactly', async () => {
        // ARRANGE
        const { persist, dispose, invoke } = createAuditResponsesFixture({
            contentLength: '9007199254740993',
            contentType: 'application/pdf',
        });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledExactlyOnceWith({
            requestId: 'request-8b376e46-c2fc-4f75-a224-5e11f8cf0401',
            applicationId,
            workspaceId,
            fileId,
            method: 'HEAD',
            endpoint: '/files/:workspaceId/:fileId',
            level: 'info',
            statusCode: 200,
            responseTime: 12.75,
            contentLength: 9_007_199_254_740_993n,
            contentType: 'application/pdf',
            message: 'OK',
        });
        expect(dispose).toHaveBeenCalledOnce();
    });

    test.each([
        [16, 16n],
        [-1, 0n],
        [Number.MAX_SAFE_INTEGER + 1, 0n],
        ['invalid', 0n],
        ['9'.repeat(39), 0n],
        [undefined, 0n],
    ])('records length %s as %s', async (contentLength, expected) => {
        // ARRANGE
        const { persist, invoke } = createAuditResponsesFixture({
            contentLength,
            contentType: ' ',
        });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledWith(
            expect.objectContaining({ contentLength: expected, contentType: 'unknown' })
        );
    });

    test.each([
        [404, 'warn', 'Not Found'],
        [599, 'error', 'HTTP 599'],
    ])('records HTTP %i with stable status metadata', async (statusCode, level, message) => {
        // ARRANGE
        const { persist, invoke } = createAuditResponsesFixture({ statusCode });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledWith(
            expect.objectContaining({ level, message, workspaceId: null, fileId: null })
        );
    });

    test('omits the workspace reference after a successful deletion', async () => {
        // ARRANGE
        const { persist, invoke } = createAuditResponsesFixture({
            statusCode: 204,
            method: 'DELETE',
        });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledWith(expect.objectContaining({ workspaceId: null }));
    });

    test.each([{ writableEnded: false }, { responseError: new Error('Socket error') }])(
        'skips an unfinished or failed response',
        async (options) => {
            // ARRANGE
            const { persist, invoke } = createAuditResponsesFixture(options);
            // ACT
            await invoke();
            // ASSERT
            expect(persist).not.toHaveBeenCalled();
        }
    );

    test('warns and releases the audit scope when persistence fails', async () => {
        // ARRANGE
        const { persist, dispose, warn, invoke } = createAuditResponsesFixture();
        const error = new Error('Database unavailable');
        persist.mockRejectedValueOnce(error);
        // ACT
        await invoke();

        // ASSERT
        expect(dispose).toHaveBeenCalledOnce();
        expect(warn).toHaveBeenCalledWith(
            expect.objectContaining({ err: error }),
            'Response audit log write failed'
        );
    });
});
