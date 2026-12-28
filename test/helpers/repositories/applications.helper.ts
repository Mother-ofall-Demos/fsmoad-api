import type { ApplicationsRepositoryPort } from '../../../src/domain/ports/applications-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockApplicationsRepository() {
    return createMockPort<ApplicationsRepositoryPort>({
        getAllocatedQuotaBytes: true,
        getAll: true,
        findById: true,
        findByIdForUpdate: true,
        updateUsedBytes: true,
        updateReservedBytes: true,
        insert: true,
        updateName: true,
        updateStatus: true,
        updateQuota: true,
        delete: true,
    });
}
