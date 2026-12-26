import { afterEach, describe, expect, test, vi } from 'vitest';

import { createBarrier } from '../../../../test/helpers/concurrency/barrier.helper.ts';
import { createLiveHealthFixture } from '../../../../test/helpers/fixtures/services/health.helper.ts';

describe('LiveHealthService', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test.each([
        [false, false, false, 'healthy'],
        [true, false, false, 'degraded'],
        [false, true, false, 'degraded'],
        [false, false, true, 'degraded'],
        [true, true, false, 'degraded'],
        [true, false, true, 'degraded'],
        [false, true, true, 'degraded'],
        [true, true, true, 'unhealthy'],
    ] as const)(
        'reports objects failure=%s, staging failure=%s, database failure=%s as %s',
        async (objectsFailed, stagingFailed, databaseFailed, status) => {
            // ARRANGE
            const { service, objectsHealthCheck, stagingHealthCheck, databaseHealthCheck } =
                createLiveHealthFixture();
            for (const [probe, failed] of [
                [objectsHealthCheck, objectsFailed],
                [stagingHealthCheck, stagingFailed],
                [databaseHealthCheck, databaseFailed],
            ] as const) {
                if (failed) probe.check.mockRejectedValue(new Error('Sensitive dependency error'));
            }

            // ACT
            const actual = await service.getStatus();

            // ASSERT
            expect(actual).toEqual({
                status,
                components: {
                    api: { status: 'healthy' },
                    storage: {
                        objects: { status: objectsFailed ? 'unhealthy' : 'healthy' },
                        staging: { status: stagingFailed ? 'unhealthy' : 'healthy' },
                    },
                    database: { status: databaseFailed ? 'unhealthy' : 'healthy' },
                },
                timestamp: '2026-12-15T11:30:00.000Z',
            });
            expect(objectsHealthCheck.check).toHaveBeenCalledTimes(1);
            expect(stagingHealthCheck.check).toHaveBeenCalledTimes(1);
            expect(databaseHealthCheck.check).toHaveBeenCalledTimes(1);
        }
    );

    test('rechecks dependencies and timestamps on every request after recovery', async () => {
        // ARRANGE
        const { service, databaseHealthCheck, utcDateService } = createLiveHealthFixture();
        databaseHealthCheck.check.mockRejectedValueOnce(new Error('Database offline'));
        // ACT
        const unavailable = await service.getStatus();
        // ASSERT
        expect(unavailable.status).toBe('degraded');

        utcDateService.now.mockReturnValue(new Date('2026-12-15T11:31:00.000Z'));
        expect(await service.getStatus()).toMatchObject({
            status: 'healthy',
            components: { database: { status: 'healthy' } },
            timestamp: '2026-12-15T11:31:00.000Z',
        });
        expect(databaseHealthCheck.check).toHaveBeenCalledTimes(2);
    });

    test('bounds all stalled checks concurrently and clears their timers', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const { service, objectsHealthCheck, stagingHealthCheck, databaseHealthCheck } =
            createLiveHealthFixture();
        for (const probe of [objectsHealthCheck, stagingHealthCheck, databaseHealthCheck]) {
            probe.check.mockImplementation(
                () =>
                    new Promise(() => {
                        // Simulate an I/O operation that never settles.
                    })
            );
        }
        const completed = vi.fn();
        const pending = service.getStatus().then(completed);
        // ACT
        await Promise.resolve();
        // ASSERT
        expect(objectsHealthCheck.check).toHaveBeenCalledTimes(1);
        expect(stagingHealthCheck.check).toHaveBeenCalledTimes(1);
        expect(databaseHealthCheck.check).toHaveBeenCalledTimes(1);

        await vi.advanceTimersByTimeAsync(1999);
        expect(completed).not.toHaveBeenCalled();
        await vi.advanceTimersByTimeAsync(1);
        await pending;
        expect(completed).toHaveBeenCalledWith(expect.objectContaining({ status: 'unhealthy' }));
        expect(vi.getTimerCount()).toBe(0);
    });

    test('isolates a timeout and handles a dependency throwing synchronously', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const { service, objectsHealthCheck, databaseHealthCheck } = createLiveHealthFixture();
        objectsHealthCheck.check.mockImplementation(
            () =>
                new Promise(() => {
                    // Simulate an I/O operation that never settles.
                })
        );
        databaseHealthCheck.check.mockImplementation(() => {
            throw new Error('Database unavailable');
        });
        const pending = service.getStatus();
        // ACT
        await vi.advanceTimersByTimeAsync(2000);
        // ASSERT
        expect(await pending).toMatchObject({
            status: 'degraded',
            components: {
                api: { status: 'healthy' },
                storage: { objects: { status: 'unhealthy' }, staging: { status: 'healthy' } },
                database: { status: 'unhealthy' },
            },
        });
        expect(vi.getTimerCount()).toBe(0);
    });

    test.each(['objectsHealthCheck', 'stagingHealthCheck', 'databaseHealthCheck'] as const)(
        'keeps one outstanding %s operation across repeated timed-out probes',
        async (dependency) => {
            // ARRANGE
            vi.useFakeTimers();
            const fixture = createLiveHealthFixture();
            const stalled = createBarrier();
            // ACT
            fixture[dependency].check.mockReturnValue(stalled.promise);

            // ASSERT
            for (let probe = 0; probe < 3; probe++) {
                const pending = fixture.service.getStatus();
                await vi.advanceTimersByTimeAsync(2000);

                expect(await pending).toMatchObject({ status: 'degraded' });
                expect(fixture[dependency].check).toHaveBeenCalledTimes(1);
                expect(vi.getTimerCount()).toBe(0);
            }
        }
    );

    test('shares active operations between concurrent probes', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const { service, objectsHealthCheck, stagingHealthCheck, databaseHealthCheck } =
            createLiveHealthFixture();
        const active = createBarrier();
        const checks = [objectsHealthCheck, stagingHealthCheck, databaseHealthCheck];
        for (const check of checks) check.check.mockReturnValue(active.promise);

        const pending = [service.getStatus(), service.getStatus()];
        // ACT
        await vi.advanceTimersByTimeAsync(0);
        // ASSERT
        for (const check of checks) expect(check.check).toHaveBeenCalledTimes(1);

        active.release();
        expect(await Promise.all(pending)).toMatchObject([
            { status: 'healthy' },
            { status: 'healthy' },
        ]);
        expect(vi.getTimerCount()).toBe(0);
    });

    test.each([false, true])(
        'retries after a timed-out operation settles (rejected=%s)',
        async (rejected) => {
            // ARRANGE
            vi.useFakeTimers();
            const { service, databaseHealthCheck } = createLiveHealthFixture();
            const active = createBarrier();
            databaseHealthCheck.check.mockReturnValueOnce(
                active.promise.then(() => {
                    if (rejected) throw new Error('Late database failure');
                })
            );

            const pending = service.getStatus();
            // ACT
            await vi.advanceTimersByTimeAsync(2000);
            // ASSERT
            expect(await pending).toMatchObject({
                status: 'degraded',
                components: { database: { status: 'unhealthy' } },
            });

            // Reuse the completed timeout result while its database operation is still pending.
            expect(await service.getStatus()).toMatchObject({ status: 'degraded' });
            expect(databaseHealthCheck.check).toHaveBeenCalledTimes(1);
            expect(vi.getTimerCount()).toBe(0);

            active.release();
            await vi.advanceTimersByTimeAsync(0);
            expect(await service.getStatus()).toMatchObject({
                status: 'healthy',
                components: { database: { status: 'healthy' } },
            });
            expect(databaseHealthCheck.check).toHaveBeenCalledTimes(2);
            expect(vi.getTimerCount()).toBe(0);
        }
    );
});
