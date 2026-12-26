import { afterEach, describe, expect, test, vi } from 'vitest';

import { createBarrier } from '../../../../test/helpers/concurrency/barrier.helper.ts';
import {
    createHealthLivenessFixture,
    createLiveHealthFixture,
} from '../../../../test/helpers/fixtures/services/health.helper.ts';
import { HEALTH_STATUS } from '../../../domain/types/health/status.type.ts';
import { ReadyHealthService } from './ready-health.service.ts';

describe('ReadyHealthService', () => {
    afterEach(() => {
        vi.useRealTimers();
    });

    test.each([
        [HEALTH_STATUS.HEALTHY, false, HEALTH_STATUS.HEALTHY],
        [HEALTH_STATUS.DEGRADED, false, HEALTH_STATUS.DEGRADED],
        [HEALTH_STATUS.UNHEALTHY, false, HEALTH_STATUS.UNHEALTHY],
        [HEALTH_STATUS.HEALTHY, true, HEALTH_STATUS.DEGRADED],
        [HEALTH_STATUS.DEGRADED, true, HEALTH_STATUS.DEGRADED],
        [HEALTH_STATUS.UNHEALTHY, true, HEALTH_STATUS.UNHEALTHY],
    ] as const)(
        'reports dependency status=%s, overload=%s as %s without changing liveness',
        async (dependencyStatus, overloaded, expectedStatus) => {
            // ARRANGE
            const { liveHealthService } = createHealthLivenessFixture(dependencyStatus);
            const snapshot = await liveHealthService.getStatus();
            const before = structuredClone(snapshot);
            const service = new ReadyHealthService({ liveHealthService });
            const isUnderPressure = vi.fn(() => overloaded);

            // ACT
            const actual = await service.getStatus(isUnderPressure);

            // ASSERT
            expect(actual).toEqual({
                ...snapshot,
                status: expectedStatus,
                components: {
                    ...snapshot.components,
                    api: { status: overloaded ? HEALTH_STATUS.DEGRADED : HEALTH_STATUS.HEALTHY },
                },
            });
            expect(isUnderPressure).toHaveBeenCalledTimes(1);
            expect(snapshot).toEqual(before);
        }
    );

    test('samples current overload after dependency checks have finished', async () => {
        // ARRANGE
        const active = createBarrier();
        const { liveHealthService, databaseHealthCheck } = createHealthLivenessFixture();
        databaseHealthCheck.check.mockReturnValueOnce(active.promise);
        const service = new ReadyHealthService({ liveHealthService });
        let overloaded = false;
        // ACT
        const isUnderPressure = vi.fn(() => overloaded);
        const pending = service.getStatus(isUnderPressure);
        // ASSERT
        expect(isUnderPressure).not.toHaveBeenCalled();

        overloaded = true;
        active.release();

        expect(await pending).toMatchObject({
            status: HEALTH_STATUS.DEGRADED,
            components: { api: { status: HEALTH_STATUS.DEGRADED } },
        });
    });

    test('shares stalled operations with liveness across concurrent and repeated probes', async () => {
        // ARRANGE
        vi.useFakeTimers();
        const databaseOperation = createBarrier();
        const { service: liveHealthService, databaseHealthCheck } = createLiveHealthFixture();
        databaseHealthCheck.check.mockReturnValueOnce(databaseOperation.promise);
        const service = new ReadyHealthService({ liveHealthService });

        const pending = Promise.all([
            liveHealthService.getStatus(),
            service.getStatus(() => false),
        ]);
        // ACT
        await vi.advanceTimersByTimeAsync(2000);
        // ASSERT
        expect(await pending).toMatchObject([
            { status: HEALTH_STATUS.DEGRADED },
            { status: HEALTH_STATUS.DEGRADED },
        ]);

        await service.getStatus(() => false);
        await liveHealthService.getStatus();
        expect(databaseHealthCheck.check).toHaveBeenCalledTimes(1);
        expect(vi.getTimerCount()).toBe(0);

        databaseOperation.release();
        await vi.advanceTimersByTimeAsync(0);
        expect(await service.getStatus(() => false)).toMatchObject({
            status: HEALTH_STATUS.HEALTHY,
        });
        expect(databaseHealthCheck.check).toHaveBeenCalledTimes(2);
        expect(vi.getTimerCount()).toBe(0);
    });
});
