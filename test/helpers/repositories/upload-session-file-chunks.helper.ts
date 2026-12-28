import type { UploadSessionFileChunksRepositoryPort } from '../../../src/domain/ports/upload-session-file-chunks-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockUploadSessionFileChunksRepository() {
    return createMockPort<UploadSessionFileChunksRepositoryPort>({
        getAll: true,
        getPartRange: true,
        getCommittedBytes: true,
        getUploadProgress: true,
        findById: true,
        findByPartSign: true,
        findByPartOffset: true,
        getUploadPartsWithOffsetContent: true,
        insert: true,
        insertMany: true,
        update: true,
        delete: true,
    });
}
