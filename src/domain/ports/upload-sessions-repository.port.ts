import type { UploadSession } from '../entities/upload-session/session.entity.ts';
import type { PaginatedResult, PaginationInput } from '../schemas/pagination.schema.ts';
import type { Extension } from '../value-objects/file/extension.vo.ts';
import type { MimeType } from '../value-objects/file/mime-type.vo.ts';
import type { Namespace } from '../value-objects/file/namespace.vo.ts';
import type { UploadSessionStatus } from '../value-objects/upload-session/session-status.vo.ts';
import type { Id as WorkspaceId } from '../value-objects/workspace/id.vo.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

export interface UploadSessionScope {
    applicationId: UploadSession['applicationId'];
    workspaceId?: UploadSession['workspaceId'];
}

export type UploadSessionListScope = Pick<UploadSession, 'applicationId'>;

export interface UploadSessionFilters {
    q?: string;
    workspaceId?: WorkspaceId;
    namespace?: Namespace;
    mimeType?: MimeType;
    extension?: Extension;
    status?: UploadSessionStatus;
}

/** All operations require the verified owning application. */
export interface UploadSessionsRepositoryPort extends PagePaginationRepositoryPort<
    UploadSession,
    [],
    UploadSessionScope
> {
    /** Read under the storage lock. Count this tenant's open sessions and all tenants' pending bytes. */
    getAdmissionUsage(applicationId: UploadSession['applicationId']): Promise<{
        outstandingSessions: bigint;
        pendingBytes: bigint;
    }>;
    /** Includes every status because the workspace foreign key retains upload history. */
    existsInWorkspace(scope: Required<UploadSessionScope>): Promise<boolean>;
    /** Checks names reserved by created, uploading, committing, or completed sessions. */
    existsByName(
        scope: UploadSessionScope,
        namespace: UploadSession['namespace'],
        name: UploadSession['name']
    ): Promise<boolean>;
    getAll(
        scope: UploadSessionListScope,
        pagination?: PaginationInput,
        filters?: UploadSessionFilters
    ): Promise<PaginatedResult<UploadSession>>;
    /** Loads the owning workspace and ordered file chunks. */
    findByIdWithChunks(
        applicationId: UploadSession['applicationId'],
        id: UploadSession['id']
    ): Promise<UploadSession | null>;
    /** Locks the session in the caller's transaction before changing upload progress. */
    findByIdForUpdate(
        applicationId: UploadSession['applicationId'],
        id: UploadSession['id']
    ): Promise<UploadSession | null>;
    /** Persists upload progress and status while preserving the original file properties. */
    update(scope: UploadSessionScope, session: UploadSession): Promise<UploadSession>;
}
