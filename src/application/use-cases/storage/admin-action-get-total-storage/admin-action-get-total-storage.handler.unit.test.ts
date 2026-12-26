import { describe, expect, test } from 'vitest';

import { createAdminActionGetTotalStorageFixture } from '../../../../../test/helpers/fixtures/storage/handlers.helper.ts';

describe('AdminActionGetTotalStorageHandler', () => {
    test('returns physical capacity and application accounting as exact JSON-safe counters', async () => {
        // ARRANGE
        const { handler, diskSpaceService, storageRepository } =
            createAdminActionGetTotalStorageFixture();
        const result = await handler.execute({});
        const serialized = JSON.stringify(result);

        // ACT
        const actual = JSON.parse(serialized);

        // ASSERT
        expect(actual).toEqual({
            physicalDiskSpace: {
                maximum: '18446744073709551616',
                available: '9007199254740994',
                used: '3',
            },
            measuredAnalytics: {
                totalQuotaBytes: '9223372036854775808',
                usedBytes: '9007199254740993',
                reservedBytes: '2',
                sumedUsedBytes: '9007199254740995',
            },
        });
        expect(diskSpaceService.getTotalDiskSpace).toHaveBeenCalledExactlyOnceWith();
        expect(diskSpaceService.getSpace).toHaveBeenCalledExactlyOnceWith();
        expect(storageRepository.getTotalBytes).toHaveBeenCalledExactlyOnceWith();
    });

    test('returns zero counters when the filesystem and applications are empty', async () => {
        // ARRANGE
        const { handler, diskSpaceService, storageRepository } =
            createAdminActionGetTotalStorageFixture();
        diskSpaceService.getTotalDiskSpace.mockResolvedValue(0n);
        diskSpaceService.getSpace.mockResolvedValue({ availableBytes: 0n, usedBytes: 0n });
        storageRepository.getTotalBytes.mockResolvedValue({ quota: 0n, used: 0n, reserved: 0n });

        // ACT
        const actual = await handler.execute({});

        // ASSERT
        expect(actual).toEqual({
            physicalDiskSpace: { maximum: '0', available: '0', used: '0' },
            measuredAnalytics: {
                totalQuotaBytes: '0',
                usedBytes: '0',
                reservedBytes: '0',
                sumedUsedBytes: '0',
            },
        });
    });

    test.each(['getTotalDiskSpace', 'getSpace', 'getTotalBytes'] as const)(
        'propagates %s failures without returning assumed totals',
        async (method) => {
            // ARRANGE
            const { handler, diskSpaceService, storageRepository } =
                createAdminActionGetTotalStorageFixture();
            const error = new Error('Storage measurement failed');
            const operation =
                method === 'getTotalBytes' ? storageRepository[method] : diskSpaceService[method];
            operation.mockRejectedValue(error);

            // ACT
            const actual = handler.execute({});

            // ASSERT
            await expect(actual).rejects.toBe(error);
        }
    );
});
