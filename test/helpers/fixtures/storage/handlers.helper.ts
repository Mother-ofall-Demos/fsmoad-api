import { AdminActionGetTotalStorageHandler } from '../../../../src/application/use-cases/storage/admin-action-get-total-storage/admin-action-get-total-storage.handler.ts';
import { createMockStorageRepository } from '../../repositories/storage.helper.ts';
import { createMockDiskSpaceService } from '../../services/disk-space.helper.ts';

export function createAdminActionGetTotalStorageFixture() {
    const diskSpaceService = createMockDiskSpaceService();
    diskSpaceService.getTotalDiskSpace.mockResolvedValue(18_446_744_073_709_551_616n);
    diskSpaceService.getSpace.mockResolvedValue({
        availableBytes: 9_007_199_254_740_994n,
        usedBytes: 3n,
    });
    const storageRepository = createMockStorageRepository();
    storageRepository.getTotalBytes.mockResolvedValue({
        quota: 9_223_372_036_854_775_808n,
        used: 9_007_199_254_740_993n,
        reserved: 2n,
    });
    const handler = new AdminActionGetTotalStorageHandler({ diskSpaceService, storageRepository });
    return { handler, diskSpaceService, storageRepository };
}
