import type { Workspace } from '../entities/workspace/workspace.entity.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

/** All operations require the verified owning application identity. */
export interface WorkspacesRepositoryPort extends PagePaginationRepositoryPort<
    Workspace,
    [],
    Workspace['applicationId']
> {
    /** Lists every workspace owned by the verified application, ordered by ID. */
    listAll(applicationId: Workspace['applicationId']): Promise<Workspace[]>;
    /** Locks the scoped workspace against deletion and new file references. */
    findByIdForUpdate(
        applicationId: Workspace['applicationId'],
        id: Workspace['id']
    ): Promise<Workspace | null>;
    getBySlug(
        applicationId: Workspace['applicationId'],
        slug: Workspace['slug']
    ): Promise<Workspace | null>;
    existsBySlug(
        applicationId: Workspace['applicationId'],
        slug: Workspace['slug']
    ): Promise<boolean>;
    existsByName(
        applicationId: Workspace['applicationId'],
        name: Workspace['name']
    ): Promise<boolean>;
}
