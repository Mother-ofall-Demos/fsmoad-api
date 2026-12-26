import { describe, expect, test } from 'vitest';

import { createAdminActionCreateApplicationFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { APPLICATION_DEFAULT_QUOTA_BYTES } from '../../../../domain/constants/application.constants.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../responses/applications.responses.ts';

describe('AdminActionCreateApplicationHandler', () => {
    test('checks allocations after acquiring the lock and persists the requested quota before committing', async () => {
        // ARRANGE
        const { handler, events } = createAdminActionCreateApplicationFixture();
        // ACT
        const result = await handler.execute({
            name: 'New app',
            status: 'active',
            quotaBytes: 80n,
        });
        // ASSERT
        expect(result).toEqual({
            ok: true,
            value: {
                id: '4e4e1819-911d-4cb7-a121-e9cc49cb5188',
                name: 'New app',
                status: 'active',
                quotaBytes: '80',
                usedBytes: '0',
                reservedBytes: '0',
                createdAt: '2026-11-12T12:00:00.000Z',
                updatedAt: '2026-11-12T12:00:00.000Z',
            },
        });
        expect(events).toEqual(['begin', 'lock', 'allocated', 'capacity', 'insert', 'commit']);
    });

    test('returns the expected failure without inserting when the quota cannot fit', async () => {
        // ARRANGE
        const { handler, dependencies, events } = createAdminActionCreateApplicationFixture();
        // ACT
        const actual = await handler.execute({
            name: 'Too large',
            status: 'active',
            quotaBytes: 81n,
        });

        // ASSERT
        expect(actual).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
        expect(events).toEqual(['begin', 'lock', 'allocated', 'capacity', 'rollback']);
        expect(dependencies.applicationsRepository.insert).not.toHaveBeenCalled();
    });

    test('checks and persists the default quota when none was supplied', async () => {
        // ARRANGE
        const defaultQuota = BigInt(APPLICATION_DEFAULT_QUOTA_BYTES);
        const { handler } = createAdminActionCreateApplicationFixture(defaultQuota, 0n);
        // ACT
        const result = await handler.execute({ name: 'Default', status: 'suspended' });
        // ASSERT
        expect(result.ok && result.value.quotaBytes).toBe(defaultQuota.toString());
        const tooSmall = createAdminActionCreateApplicationFixture(defaultQuota - 1n, 0n);
        expect(await tooSmall.handler.execute({ name: 'Default', status: 'active' })).toEqual(
            failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE)
        );
    });

    test.each([100n, 101n])(
        'clamps remaining space to zero when already allocated %s',
        async (allocated) => {
            // ARRANGE
            const { handler } = createAdminActionCreateApplicationFixture(100n, allocated);
            // ACT
            const actual = await handler.execute({
                name: 'One byte',
                status: 'active',
                quotaBytes: 1n,
            });

            // ASSERT
            expect(actual).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
            const result = await handler.execute({
                name: 'Empty',
                status: 'active',
                quotaBytes: 0n,
            });
            expect(result.ok && result.value.quotaBytes).toBe('0');
        }
    );

    test('uses total allocatable capacity without subtracting existing file usage twice', async () => {
        // ARRANGE
        const { handler, dependencies } = createAdminActionCreateApplicationFixture(100n, 80n);
        dependencies.diskSpaceService.getSpace.mockResolvedValue({
            usedBytes: 60n,
            availableBytes: 40n,
        });
        // ACT
        const result = await handler.execute({
            name: 'Remaining',
            status: 'active',
            quotaBytes: 20n,
        });
        // ASSERT
        expect(result.ok).toBe(true);
    });

    test('compares quota totals exactly beyond Number.MAX_SAFE_INTEGER', async () => {
        // ARRANGE
        const { handler } = createAdminActionCreateApplicationFixture(
            9_007_199_254_741_000n,
            9_007_199_254_740_993n
        );
        // ACT
        const fitting = await handler.execute({ name: 'Fits', status: 'active', quotaBytes: 7n });
        // ASSERT
        expect(fitting.ok).toBe(true);
        expect(
            await handler.execute({ name: 'Too large', status: 'active', quotaBytes: 8n })
        ).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
    });

    test('rejects invalid commands before opening the transaction', async () => {
        // ARRANGE
        const { handler, events } = createAdminActionCreateApplicationFixture();
        // ACT
        const actual = handler.execute({ name: '', status: 'active', quotaBytes: 1n });

        // ASSERT
        await expect(actual).rejects.toThrow();
        await expect(
            handler.execute({ name: 'Invalid', status: 'active', quotaBytes: -1n })
        ).rejects.toThrow();
        expect(events).toEqual([]);
    });

    test.each(['lock', 'allocation', 'capacity', 'insert'] as const)(
        'propagates %s errors through the transaction boundary',
        async (stage) => {
            // ARRANGE
            const { handler, dependencies, events } = createAdminActionCreateApplicationFixture();
            const error = new Error('Unexpected failure');
            const operations = {
                lock: dependencies.storageLock.acquire,
                allocation: dependencies.applicationsRepository.getAllocatedQuotaBytes,
                capacity: dependencies.diskSpaceService.getSpace,
                insert: dependencies.applicationsRepository.insert,
            };
            operations[stage].mockRejectedValueOnce(error);
            // ACT
            const actual = handler.execute({ name: 'New app', status: 'active', quotaBytes: 1n });

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(events.at(-1)).toBe('rollback');
        }
    );
});
