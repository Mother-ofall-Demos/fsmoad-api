import type { FilesRepositoryPort } from '../../../src/domain/ports/files-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockFilesRepository() {
    const port = createMockPort<FilesRepositoryPort>({
        existsByName: true,
        getAll: true,
        findById: true,
        findByIdForApplication: true,
        findByWorkspaceAndPath: true,
        findByWorkspaceSlugAndFileName: true,
        findByIdForUpdate: true,
        listAllForUpdate: true,
        insert: true,
        update: true,
        updateDetails: true,
        updateWorkspace: true,
        updateWorkspaceBatch: true,
        delete: true,
        hardDeleteBatch: true,
        restore: true,
    });
    port.existsByName.mockResolvedValue(false);
    return port;
}
