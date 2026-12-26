import { describe, expect, test } from 'vitest';

import { createMockDiskSpaceService } from '../../../../test/helpers/services/disk-space.helper.ts';
import { SystemQuotaService } from './system-quota.service.ts';

describe('SystemQuotaService', () => {
    test.each([
        { limit: null, used: 100n, free: 900n, maximum: 1000n, available: 900n },
        { limit: 800n, used: 100n, free: 900n, maximum: 800n, available: 700n },
        { limit: 2000n, used: 100n, free: 900n, maximum: 1000n, available: 900n },
        { limit: 100n, used: 100n, free: 900n, maximum: 100n, available: 0n },
        { limit: 50n, used: 100n, free: 900n, maximum: 50n, available: 0n },
        { limit: 0n, used: 0n, free: 900n, maximum: 0n, available: 0n },
        { limit: null, used: 100n, free: 0n, maximum: 100n, available: 0n },
    ])('bounds configured quota $limit by usage and free disk', async (fixture) => {
        // ARRANGE
        const diskSpaceService = createMockDiskSpaceService();
        diskSpaceService.getSpace.mockResolvedValue({
            usedBytes: fixture.used,
            availableBytes: fixture.free,
        });
        const service = new SystemQuotaService({
            systemQuotaBytes: fixture.limit,
            diskSpaceService,
        });
        // ACT
        const actual = await service.getQuota();

        // ASSERT
        expect(actual).toEqual({
            configuredQuotaBytes: fixture.limit,
            usedBytes: fixture.used,
            diskAvailableBytes: fixture.free,
            maximumBytes: fixture.maximum,
            availableBytes: fixture.available,
        });
    });

    test('checks fresh space and usage before every decision, including after deletion', async () => {
        // ARRANGE
        const diskSpaceService = createMockDiskSpaceService();
        const getSpace = diskSpaceService.getSpace
            .mockResolvedValueOnce({ usedBytes: 1024n, availableBytes: 10_000n })
            .mockResolvedValueOnce({ usedBytes: 1024n, availableBytes: 100n })
            .mockResolvedValueOnce({ usedBytes: 1025n, availableBytes: 10_000n })
            .mockResolvedValueOnce({ usedBytes: 0n, availableBytes: 10_000n });
        const service = new SystemQuotaService({
            systemQuotaBytes: 2048n,
            diskSpaceService,
        });
        // ACT
        const actual = await service.isAvailable('1KB');

        // ASSERT
        expect(actual).toBe(true);
        expect(await service.isAvailable(101)).toBe(false);
        expect(await service.isAvailable(1024n)).toBe(false);
        expect(await service.isAvailable('0.001953125MB')).toBe(true);
        expect(getSpace).toHaveBeenCalledTimes(4);
    });

    test('keeps exact comparisons above Number.MAX_SAFE_INTEGER', async () => {
        // ARRANGE
        const diskSpaceService = createMockDiskSpaceService();
        diskSpaceService.getSpace.mockResolvedValue({
            usedBytes: 0n,
            availableBytes: 9_007_199_254_740_993n,
        });
        const service = new SystemQuotaService({
            systemQuotaBytes: null,
            diskSpaceService,
        });
        // ACT
        const actual = await service.isAvailable('9007199254740993');

        // ASSERT
        expect(actual).toBe(true);
        expect(await service.isAvailable('9007199254740994')).toBe(false);
    });

    test('accepts an empty request on a full disk but rejects wildcard requests', async () => {
        // ARRANGE
        const diskSpaceService = createMockDiskSpaceService();
        diskSpaceService.getSpace.mockResolvedValue({ usedBytes: 0n, availableBytes: 0n });
        const service = new SystemQuotaService({
            systemQuotaBytes: 0n,
            diskSpaceService,
        });
        // ACT
        const actual = await service.isAvailable(0);

        // ASSERT
        expect(actual).toBe(true);
        expect(await service.isAvailable(1)).toBe(false);
        await expect(service.isAvailable('*')).rejects.toThrow(RangeError);
    });

    test('propagates failed measurements rather than authorizing work with stale space', async () => {
        // ARRANGE
        const error = new Error('disk unavailable');
        const diskSpaceService = createMockDiskSpaceService();
        diskSpaceService.getSpace.mockRejectedValue(error);
        const service = new SystemQuotaService({
            systemQuotaBytes: null,
            diskSpaceService,
        });
        // ACT
        const actual = service.getQuota();

        // ASSERT
        await expect(actual).rejects.toBe(error);
        await expect(service.isAvailable(1)).rejects.toBe(error);
    });

    test('reports fresh physical capacity independently of the configured quota', async () => {
        // ARRANGE
        const diskSpaceService = createMockDiskSpaceService();
        diskSpaceService.getTotalDiskSpace
            .mockResolvedValueOnce(9_007_199_254_740_993n)
            .mockResolvedValueOnce(9_007_199_254_740_994n);
        diskSpaceService.getAvailableDiskSpace
            .mockResolvedValueOnce(2048n)
            .mockResolvedValueOnce(0n);
        const service = new SystemQuotaService({ systemQuotaBytes: 0n, diskSpaceService });
        // ACT
        const actual = await service.getTotalDiskSpace();

        // ASSERT
        expect(actual).toBe(9_007_199_254_740_993n);
        expect(await service.getTotalDiskSpace()).toBe(9_007_199_254_740_994n);
        expect(await service.getAvailableDiskSpace()).toBe(2048n);
        expect(await service.getAvailableDiskSpace()).toBe(0n);
        expect(diskSpaceService.getSpace).not.toHaveBeenCalled();
    });

    test('propagates physical capacity measurement failures', async () => {
        // ARRANGE
        const error = new Error('disk unavailable');
        const diskSpaceService = createMockDiskSpaceService();
        diskSpaceService.getTotalDiskSpace.mockRejectedValue(error);
        diskSpaceService.getAvailableDiskSpace.mockRejectedValue(error);
        const service = new SystemQuotaService({
            systemQuotaBytes: null,
            diskSpaceService,
        });
        // ACT
        const actual = service.getTotalDiskSpace();

        // ASSERT
        await expect(actual).rejects.toBe(error);
        await expect(service.getAvailableDiskSpace()).rejects.toBe(error);
    });
});
