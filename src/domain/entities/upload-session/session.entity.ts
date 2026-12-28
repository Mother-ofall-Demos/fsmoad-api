import { DEFAULT_UPLOAD_SESSION_STATUS } from '../../constants/upload-session.constants.ts';
import { DomainError } from '../../errors/domain.error.ts';
import type { IdGeneratorPort } from '../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../ports/utc-date.port.ts';
import type Entity from '../../shared/entity.base.ts';
import { UPLOAD_SESSION_STATUS } from '../../types/upload-session/session-status.types.ts';
import type { Id as ApplicationId } from '../../value-objects/application/id.vo.ts';
import type { Extension } from '../../value-objects/file/extension.vo.ts';
import type { Metadata } from '../../value-objects/file/metadata.vo.ts';
import type { MimeType } from '../../value-objects/file/mime-type.vo.ts';
import type { Name } from '../../value-objects/file/name.vo.ts';
import type { Namespace } from '../../value-objects/file/namespace.vo.ts';
import { SearchTerm } from '../../value-objects/file/search-term.vo.ts';
import type { Id as FileChunkId } from '../../value-objects/upload-session/chunk-id.vo.ts';
import { FilePublicationMetadata } from '../../value-objects/upload-session/file-publication-metadata.vo.ts';
import { PartsOnDemand } from '../../value-objects/upload-session/parts-on-demand.vo.ts';
import { Id } from '../../value-objects/upload-session/session-id.vo.ts';
import { UploadSessionStatus } from '../../value-objects/upload-session/session-status.vo.ts';
import type { TotalSizeBytes } from '../../value-objects/upload-session/total-size-bytes.vo.ts';
import type { Id as WorkspaceId } from '../../value-objects/workspace/id.vo.ts';
import type { Workspace } from '../workspace/workspace.entity.ts';
import type { UpdateSessionFileChunk } from './file-chunk.entity.ts';

const EXPIRES_IN_MS = 7 * 24 * 60 * 60 * 1000; // expires in 7 days

export class UploadSession implements Entity {
    private readonly _id: Id;
    private readonly _applicationId: ApplicationId;
    private readonly _workspaceId: WorkspaceId;
    private readonly _workspace: Workspace | null;
    private _name: Name;
    private readonly _namespace: Namespace;
    private readonly _mimeType: MimeType;
    private readonly _extension: Extension;
    private readonly _totalSizeBytes: TotalSizeBytes;
    private readonly _partsOnDemand: PartsOnDemand;
    private readonly _metadata: Metadata;
    private _status: UploadSessionStatus;
    private _lastChunkUploadedId: FileChunkId | null;
    private _lastChunkUploaded: UpdateSessionFileChunk | null; // not in db
    private readonly _createdAt: Date;
    private _lastChunkUploadedAt: Date | null;
    private _completedAt: Date | null;
    private _filePublicationMetadata: FilePublicationMetadata;
    private readonly _expiresAt: Date;
    private _searchTerm: SearchTerm;

    // not in db
    private readonly _fileChunks: UpdateSessionFileChunk[];

    private constructor(properties: {
        id: Id;
        applicationId: ApplicationId;
        workspaceId: WorkspaceId;
        workspace: Workspace | null;
        name: Name;
        namespace: Namespace;
        mimeType: MimeType;
        extension: Extension;
        totalSizeBytes: TotalSizeBytes;
        partsOnDemand?: PartsOnDemand;
        metadata: Metadata;
        status: UploadSessionStatus;
        lastChunkUploadedId: FileChunkId | null;
        lastChunkUploaded: UpdateSessionFileChunk | null;
        createdAt: Date;
        lastChunkUploadedAt: Date | null;
        completedAt: Date | null;
        filePublicationMetadata: FilePublicationMetadata;
        expiresAt: Date;
        searchTerm: SearchTerm;
        fileChunks: UpdateSessionFileChunk[];
    }) {
        this._id = properties.id;
        this._applicationId = properties.applicationId;
        this._workspaceId = properties.workspaceId;
        this._workspace = properties.workspace;
        this._name = properties.name;
        this._namespace = properties.namespace;
        this._mimeType = properties.mimeType;
        this._extension = properties.extension;
        this._totalSizeBytes = properties.totalSizeBytes;
        this._partsOnDemand = properties.partsOnDemand ?? PartsOnDemand.from(false);
        this._metadata = properties.metadata;
        this._status = properties.status;
        this._lastChunkUploadedId = properties.lastChunkUploadedId;
        this._lastChunkUploaded = properties.lastChunkUploaded;
        this._createdAt = properties.createdAt;
        this._lastChunkUploadedAt = properties.lastChunkUploadedAt;
        this._completedAt = properties.completedAt;
        this._filePublicationMetadata = properties.filePublicationMetadata;
        this._expiresAt = properties.expiresAt;
        this._searchTerm = properties.searchTerm;
        this._fileChunks = properties.fileChunks;
    }

    static create(
        properties: {
            applicationId: ApplicationId;
            workspaceId: WorkspaceId;
            name: Name;
            namespace: Namespace;
            mimeType: MimeType;
            extension: Extension;
            totalSizeBytes: TotalSizeBytes;
            partsOnDemand?: PartsOnDemand;
            metadata: Metadata;
            lastChunkUploadedId?: FileChunkId | null;
            fileChunks: UpdateSessionFileChunk[];
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ): UploadSession {
        const now = dependencies.utcDateService.now();

        return new UploadSession({
            id: Id.generate(dependencies.idGenerator),
            ...properties,
            workspace: null,
            status: UploadSessionStatus.from(DEFAULT_UPLOAD_SESSION_STATUS),
            lastChunkUploadedId: properties.lastChunkUploadedId ?? null,
            lastChunkUploaded: null,
            createdAt: now,
            lastChunkUploadedAt: null,
            completedAt: null,
            filePublicationMetadata: FilePublicationMetadata.from(null),
            expiresAt: new Date(now.getTime() + EXPIRES_IN_MS),
            searchTerm: SearchTerm.generate(
                properties.name,
                properties.namespace,
                properties.mimeType,
                properties.extension
            ),
        });
    }

    static from(properties: {
        id: Id;
        applicationId: ApplicationId;
        workspaceId: WorkspaceId;
        workspace: Workspace | null;
        name: Name;
        namespace: Namespace;
        mimeType: MimeType;
        extension: Extension;
        totalSizeBytes: TotalSizeBytes;
        partsOnDemand?: PartsOnDemand;
        metadata: Metadata;
        status: UploadSessionStatus;
        lastChunkUploadedId: FileChunkId | null;
        lastChunkUploaded: UpdateSessionFileChunk | null;
        createdAt: Date;
        lastChunkUploadedAt: Date | null;
        completedAt: Date | null;
        filePublicationMetadata: FilePublicationMetadata;
        expiresAt: Date;
        searchTerm: SearchTerm;
        fileChunks: UpdateSessionFileChunk[];
    }): UploadSession {
        return new UploadSession(properties);
    }

    get id(): Id {
        return this._id;
    }

    get applicationId(): ApplicationId {
        return this._applicationId;
    }

    get workspaceId(): WorkspaceId {
        return this._workspaceId;
    }

    get workspace(): Workspace | null {
        return this._workspace;
    }

    get name(): Name {
        return this._name;
    }

    get namespace(): Namespace {
        return this._namespace;
    }

    get mimeType(): MimeType {
        return this._mimeType;
    }

    get extension(): Extension {
        return this._extension;
    }

    get totalSizeBytes(): TotalSizeBytes {
        return this._totalSizeBytes;
    }

    get partsOnDemand(): PartsOnDemand {
        return this._partsOnDemand;
    }

    get metadata(): Metadata {
        return this._metadata;
    }

    get status(): UploadSessionStatus {
        return this._status;
    }

    get lastChunkUploadedId(): FileChunkId | null {
        return this._lastChunkUploadedId;
    }

    get lastChunkUploaded(): UpdateSessionFileChunk | null {
        return this._lastChunkUploaded;
    }

    get createdAt(): Date {
        return this._createdAt;
    }

    get lastChunkUploadedAt(): Date | null {
        return this._lastChunkUploadedAt;
    }

    get completedAt(): Date | null {
        return this._completedAt;
    }

    get filePublicationMetadata(): FilePublicationMetadata {
        return this._filePublicationMetadata;
    }

    recordChunkUpload(chunk: UpdateSessionFileChunk, utcDateService: UtcDatePort): void {
        if (!chunk.uploadId.equals(this._id)) {
            throw new DomainError('File chunk belongs to a different upload session');
        }
        this._lastChunkUploadedId = chunk.id;
        this._lastChunkUploaded = chunk;
        this._lastChunkUploadedAt = utcDateService.now();
        this._status = UploadSessionStatus.from(UPLOAD_SESSION_STATUS.UPLOADING);
    }

    beginCompletion(filePublicationMetadata: FilePublicationMetadata): void {
        this._filePublicationMetadata = filePublicationMetadata;
        this._status = UploadSessionStatus.from(UPLOAD_SESSION_STATUS.COMMITTING);
    }

    complete(utcDateService: UtcDatePort): void {
        this._completedAt = utcDateService.now();
        this._status = UploadSessionStatus.from(UPLOAD_SESSION_STATUS.COMPLETED);
    }

    abort(): void {
        this._status = UploadSessionStatus.from(UPLOAD_SESSION_STATUS.ABORTED);
    }

    get expiresAt(): Date {
        return this._expiresAt;
    }

    get searchTerm(): SearchTerm {
        return this._searchTerm;
    }

    get fileChunks(): UpdateSessionFileChunk[] {
        return [...this._fileChunks];
    }

    updateDetails(properties: { name: Name }): void {
        this._name = properties.name;
        this._searchTerm = SearchTerm.generate(
            this._name,
            this._namespace,
            this._mimeType,
            this._extension
        );
    }

    assignFileChunks(fileChunks: UpdateSessionFileChunk[]): void {
        this._fileChunks.push(...fileChunks);
    }

    isCompleted(): boolean {
        return this._status.value === UPLOAD_SESSION_STATUS.COMPLETED;
    }
}
