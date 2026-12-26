import type { UploadSessionsRepositoryPort } from '../../../src/domain/ports/upload-sessions-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockUploadSessionsRepository() {
    const port = createMockPort<UploadSessionsRepositoryPort>({
        existsByName: true,
        getAll: true,
        findById: true,
        findByIdWithChunks: true,
        findByIdForUpdate: true,
        insert: true,
        update: true,
        delete: true,
    });
    port.existsByName.mockResolvedValue(false);
    return port;
}
