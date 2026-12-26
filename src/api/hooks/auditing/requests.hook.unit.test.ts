import { afterEach, describe, expect, test, vi } from 'vitest';

import { createBarrier } from '../../../../test/helpers/concurrency/barrier.helper.ts';
import { createAuditRequestsFixture } from '../../../../test/helpers/http/hooks/audit-requests.helper.ts';
import { EXCLUDED_ENDPOINTS } from './log-decision.ts';

describe('auditRequests', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test.each(EXCLUDED_ENDPOINTS)(
        'skips excluded route %s across lifecycle callbacks',
        async (url) => {
            // ARRANGE
            const { invoke, persist } = createAuditRequestsFixture({
                method: 'GET',
                url: `${url.replaceAll(/:\w+/g, 'log-id')}?limit=1`,
                routeOptions: { url },
            });
            await Promise.all([invoke(), invoke()]);
            // ACT
            await invoke();
            // ASSERT
            expect(persist).not.toHaveBeenCalled();
        }
    );

    test('audits unmatched requests without a route pattern', async () => {
        // ARRANGE
        const { invoke, persist } = createAuditRequestsFixture({ routeOptions: {}, is404: true });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledWith(
            expect.objectContaining({ endpoint: '/v1/workspaces' })
        );
    });

    test('passes sanitized request details to the scoped use case', async () => {
        // ARRANGE
        const { persist, warn, invoke } = createAuditRequestsFixture();
        // ACT
        await invoke();

        // ASSERT
        expect(persist).toHaveBeenCalledExactlyOnceWith({
            requestId: 'request-9b376e46-c2fc-4f75-a224-5e11f8cf0401',
            applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
            method: 'POST',
            action: 'Create a workspace',
            endpoint: '/v1/workspaces',
            details: {
                actualEndpoint: '/v1/workspaces',
                pathParams: null,
                queryParams: null,
                body: { title: 'Documents', password: '[REDACTED]' },
            },
        });
        expect(warn).not.toHaveBeenCalled();
    });

    test.each([undefined, null, 'admin', 'invalid'])(
        'records identity %j without an owner',
        async (applicationId) => {
            // ARRANGE
            const { invoke, persist, dispose, warn } = createAuditRequestsFixture({
                applicationId,
            });
            // ACT
            await invoke();
            // ASSERT
            expect(persist).toHaveBeenCalledWith(expect.objectContaining({ applicationId: null }));
            expect(dispose).toHaveBeenCalledOnce();
            expect(warn).not.toHaveBeenCalled();
        }
    );

    test('attempts one insert across concurrent and repeated lifecycle callbacks', async () => {
        // ARRANGE
        const { invoke, persist, dispose } = createAuditRequestsFixture();
        await Promise.all([invoke(), invoke(), invoke()]);
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledOnce();
        expect(dispose).toHaveBeenCalledOnce();
    });

    test('handles a route without schema metadata', async () => {
        // ARRANGE
        const { invoke, persist } = createAuditRequestsFixture({
            routeOptions: { url: '/v1/workspaces' },
        });
        // ACT
        await invoke();
        // ASSERT
        expect(persist).toHaveBeenCalledWith(
            expect.objectContaining({ action: 'POST /v1/workspaces' })
        );
    });

    test.each(['write', 'dispose'] as const)(
        'continues after an audit %s failure',
        async (failure) => {
            // ARRANGE
            const { invoke, persist, warn, dispose } = createAuditRequestsFixture();
            const error = new Error('Audit unavailable');
            if (failure === 'write') persist.mockRejectedValueOnce(error);
            else dispose.mockRejectedValueOnce(error);

            // ACT
            await invoke();

            // ASSERT
            expect(warn).toHaveBeenCalledExactlyOnceWith(
                { err: error, method: 'POST', routePattern: '/v1/workspaces' },
                'Audit log write failed'
            );
            await invoke();
            expect(warn).toHaveBeenCalledOnce();
        }
    );

    test('continues if request metadata cannot be normalized', async () => {
        // ARRANGE
        const body = Object.defineProperty({}, 'broken', {
            enumerable: true,
            get() {
                throw new Error('Broken metadata');
            },
        });
        const { invoke, persist, warn } = createAuditRequestsFixture({ body });
        // ACT
        const actual = invoke();

        // ASSERT
        await expect(actual).resolves.toBeUndefined();
        expect(persist).toHaveBeenCalledWith(
            expect.objectContaining({ details: expect.objectContaining({ body: null }) })
        );
        expect(warn).not.toHaveBeenCalled();
    });

    test.each([false, true])(
        'bounds a stalled write and handles late settlement (rejected=%s)',
        async (rejected) => {
            // ARRANGE
            vi.useFakeTimers();
            const { invoke, persist, dispose, warn } = createAuditRequestsFixture();
            const stalled = createBarrier();
            const error = new Error('Late database failure');
            persist.mockReturnValueOnce(
                stalled.promise.then(() => {
                    if (rejected) throw error;
                })
            );
            // ACT
            const completed = vi.fn();
            const pending = invoke().then(completed);

            await vi.advanceTimersByTimeAsync(249);
            // ASSERT
            expect(completed).not.toHaveBeenCalled();
            expect(dispose).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(1);
            await pending;
            expect(completed).toHaveBeenCalledOnce();
            expect(warn).toHaveBeenCalledExactlyOnceWith(
                { method: 'POST', routePattern: '/v1/workspaces', waitMs: 250 },
                'Audit persistence exceeded request wait budget'
            );
            expect(dispose).not.toHaveBeenCalled();
            expect(vi.getTimerCount()).toBe(0);

            // onSend/onError must reuse the completed wait without another insert or timeout.
            await invoke();
            expect(persist).toHaveBeenCalledOnce();
            expect(vi.getTimerCount()).toBe(0);

            stalled.release();
            await vi.advanceTimersByTimeAsync(0);
            expect(dispose).toHaveBeenCalledOnce();
            expect(warn).toHaveBeenCalledTimes(rejected ? 2 : 1);
            if (rejected)
                expect(warn).toHaveBeenLastCalledWith(
                    { err: error, method: 'POST', routePattern: '/v1/workspaces' },
                    'Audit log write failed'
                );
        }
    );

    test('includes scope disposal in the wait budget', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const { invoke, persist, dispose, warn } = createAuditRequestsFixture();
        const stalled = createBarrier();
        dispose.mockReturnValueOnce(stalled.promise);
        const pending = invoke();
        await vi.advanceTimersByTimeAsync(250);
        // ACT
        await pending;
        // ASSERT
        expect(persist).toHaveBeenCalledOnce();
        expect(dispose).toHaveBeenCalledOnce();
        expect(warn).toHaveBeenCalledOnce();
        expect(vi.getTimerCount()).toBe(0);
        stalled.release();
        await vi.advanceTimersByTimeAsync(0);
    });

    test('does not delay health probes or rejoin their pending audit write', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const { invoke, persist, dispose, warn } = createAuditRequestsFixture({
            routeOptions: { url: '/health/live', config: { waitForAudit: false } },
        });
        const stalled = createBarrier();
        persist.mockReturnValueOnce(stalled.promise);

        await invoke();
        await invoke();
        // ACT
        await vi.advanceTimersByTimeAsync(2000);
        // ASSERT
        expect(persist).toHaveBeenCalledOnce();
        expect(dispose).not.toHaveBeenCalled();
        expect(warn).not.toHaveBeenCalled();
        expect(vi.getTimerCount()).toBe(0);
        stalled.release();
        await vi.advanceTimersByTimeAsync(0);
        expect(dispose).toHaveBeenCalledOnce();
    });

    test('clears the wait timer after a prompt audit write', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const { invoke } = createAuditRequestsFixture();
        // ACT
        await invoke();
        // ASSERT
        expect(vi.getTimerCount()).toBe(0);
    });
});
