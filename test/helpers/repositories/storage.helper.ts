import type { StorageRepositoryPort } from '../../../src/domain/ports/storage-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockStorageRepository() {
    return createMockPort<StorageRepositoryPort>({
        getTotalQuotaBytes: true,
        getTotalUsedQuotaBytes: true,
        getTotalReservedBytes: true,
        getTotalBytes: true,
    });
}
