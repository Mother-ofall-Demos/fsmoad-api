import type { UploadSessionsRepositoryPort } from '../../../src/domain/ports/upload-sessions-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockUploadSessionsRepository() {
    const port = createMockPort<UploadSessionsRepositoryPort>({
        getAdmissionUsage: true,
        existsInWorkspace: true,
        existsByName: true,
        getAll: true,
        findById: true,
        findByIdWithChunks: true,
        findByIdForUpdate: true,
        insert: true,
        update: true,
        delete: true,
    });
    port.getAdmissionUsage.mockResolvedValue({ outstandingSessions: 0n, pendingBytes: 0n });
    port.existsInWorkspace.mockResolvedValue(false);
    port.existsByName.mockResolvedValue(false);
    return port;
}
