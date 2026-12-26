import type { WorkspacesRepositoryPort } from '../../../src/domain/ports/workspaces-repository.port.ts';
import { createMockPort } from '../shared/mock-port.helper.ts';

export function createMockWorkspacesRepository() {
    return createMockPort<WorkspacesRepositoryPort>({
        listAll: true,
        findByIdForUpdate: true,
        getAll: true,
        findById: true,
        getBySlug: true,
        existsBySlug: true,
        existsByName: true,
        insert: true,
        update: true,
        delete: true,
    });
}
