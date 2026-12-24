import type { File } from '../entities/file/file.entity.ts';
import type { PaginatedResult, PaginationInput } from '../schemas/pagination.schema.ts';
import type { Extension } from '../value-objects/file/extension.vo.ts';
import type { MimeType } from '../value-objects/file/mime-type.vo.ts';
import type { Namespace } from '../value-objects/file/namespace.vo.ts';
import type { Status } from '../value-objects/file/status.vo.ts';
import type { Id as WorkspaceId } from '../value-objects/workspace/id.vo.ts';
import type { Slug as WorkspaceSlug } from '../value-objects/workspace/slug.vo.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

/** Both identities are obtained from the authorized application and workspace. */
export interface FileScope {
    applicationId: File['applicationId'];
    workspaceId: File['workspaceId'];
}

export type FileListScope = Pick<FileScope, 'applicationId'>;

export interface FileFilters {
    /** Case-insensitive substring of the file's name, namespace, MIME type, and extension text. */
    q?: string;
    workspaceId?: WorkspaceId;
    namespace?: Namespace;
    mimeType?: MimeType;
    extension?: Extension;
    status?: Status;
}

export interface FilesRepositoryPort extends PagePaginationRepositoryPort<File, [], FileScope> {
    /** Checks the exact name regardless of extension, excluding failed and purged deleted files. */
    existsByName(
        scope: FileScope,
        namespace: File['namespace'],
        name: File['name'],
        excludingId?: File['id']
    ): Promise<boolean>;
    getAll(
        scope: FileListScope,
        pagination?: PaginationInput,
        filters?: FileFilters
    ): Promise<PaginatedResult<File>>;
    findByIdForApplication(
        applicationId: File['applicationId'],
        id: File['id']
    ): Promise<File | null>;
    findByWorkspaceAndPath(
        applicationId: File['applicationId'],
        workspaceId: File['workspaceId'],
        namespace: Namespace,
        fileName: File['name'],
        extension: Extension
    ): Promise<File | null>;
    /** Returns up to two matches across the workspace's namespaces. */
    findByWorkspaceSlugAndFileName(
        applicationId: File['applicationId'],
        workspaceSlug: WorkspaceSlug,
        fileName: File['name'],
        extension: Extension
    ): Promise<File[]>;
    findByIdForUpdate(applicationId: File['applicationId'], id: File['id']): Promise<File | null>;
    /** Locks all file rows in the workspace in the caller's transaction. */
    listAllForUpdate(scope: FileScope): Promise<File[]>;
    updateDetails(scope: FileScope, file: File): Promise<File>;
    updateWorkspace(scope: FileScope, file: File): Promise<File>;
    updateWorkspaceBatch(scope: FileScope, newWorkspace: WorkspaceId): Promise<void>;
    delete(
        scope: FileScope,
        id: File['id'],
        expectedRowVersion?: File['rowVersion']
    ): Promise<void>;
    hardDeleteBatch(scope: FileScope): Promise<void>;
    restore(scope: FileScope, id: File['id']): Promise<File>;
}
