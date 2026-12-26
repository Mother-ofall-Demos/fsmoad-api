import { SystemQuotaService } from '../../../src/application/services/system-quota/system-quota.service.ts';
import type { createMockApplicationsRepository } from '../repositories/applications.helper.ts';
import { createMockDiskSpaceService } from '../services/disk-space.helper.ts';
import { createMockStorageLock } from '../services/storage-lock.helper.ts';

/** Use the real quota policy and replace only the filesystem measurement port. */
export function createSystemQuotaFixture(maximumBytes = 100n) {
    const diskSpaceService = createMockDiskSpaceService();
    diskSpaceService.getSpace.mockResolvedValue({ usedBytes: 0n, availableBytes: maximumBytes });
    const systemQuotaService = new SystemQuotaService({
        diskSpaceService,
        systemQuotaBytes: maximumBytes,
    });
    return {
        systemQuotaService,
        diskSpaceService,
    };
}

export function createQuotaAllocationDependencies(
    maximumBytes: bigint,
    allocatedBytes: bigint,
    applicationsRepository: ReturnType<typeof createMockApplicationsRepository>,
    events: string[]
) {
    const quota = createSystemQuotaFixture(maximumBytes);
    applicationsRepository.getAllocatedQuotaBytes.mockImplementation(async () => {
        events.push('allocated');
        return allocatedBytes;
    });
    quota.diskSpaceService.getSpace.mockImplementation(async () => {
        events.push('capacity');
        return { usedBytes: 0n, availableBytes: maximumBytes };
    });
    return { ...quota, storageLock: createMockStorageLock(events) };
}
