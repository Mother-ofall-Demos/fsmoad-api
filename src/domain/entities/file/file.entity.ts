import type { FileNamePort } from '../../ports/file-name.port.ts';
import type { IdGeneratorPort } from '../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../ports/utc-date.port.ts';
import type Entity from '../../shared/entity.base.ts';
import { FILE_STATUS } from '../../types/file/status.type.ts';
import type { Id as ApplicationId } from '../../value-objects/application/id.vo.ts';
import type { Checksum } from '../../value-objects/file/checksum.vo.ts';
import type { Extension } from '../../value-objects/file/extension.vo.ts';
import { Id } from '../../value-objects/file/id.vo.ts';
import type { Metadata } from '../../value-objects/file/metadata.vo.ts';
import type { MimeType } from '../../value-objects/file/mime-type.vo.ts';
import type { Name } from '../../value-objects/file/name.vo.ts';
import type { Namespace } from '../../value-objects/file/namespace.vo.ts';
import { ObjectId } from '../../value-objects/file/object-id.vo.ts';
import { RowVersion } from '../../value-objects/file/row-version.vo.ts';
import { SearchTerm } from '../../value-objects/file/search-term.vo.ts';
import type { SizeBytes } from '../../value-objects/file/size-bytes.vo.ts';
import { Status } from '../../value-objects/file/status.vo.ts';
import type { Id as WorkspaceId } from '../../value-objects/workspace/id.vo.ts';
import type { Workspace } from '../workspace/workspace.entity.ts';

export class File implements Entity {
    private readonly _id: Id;
    private readonly _applicationId: ApplicationId;
    private _workspaceId: WorkspaceId;
    private readonly _objectId: ObjectId;
    private _name: Name;
    private _namespace: Namespace;
    private readonly _mimeType: MimeType;
    private readonly _extension: Extension;
    private readonly _checksum: Checksum;
    private _metadata: Metadata;
    private readonly _sizeBytes: SizeBytes;
    private readonly _status: Status;
    private readonly _rowVersion: RowVersion;
    private readonly _createdAt: Date;
    private _updatedAt: Date;
    private readonly _deletedAt: Date | null;
    private readonly _retentionUntil: Date | null;
    private readonly _purgedAt: Date | null;
    private _searchTerm: SearchTerm;

    // not in db
    private readonly _workspace: Workspace | null;

    private constructor(properties: {
        id: Id;
        applicationId: ApplicationId;
        workspaceId: WorkspaceId;
        objectId: ObjectId;
        name: Name;
        namespace: Namespace;
        mimeType: MimeType;
        extension: Extension;
        checksum: Checksum;
        metadata: Metadata;
        sizeBytes: SizeBytes;
        status: Status;
        rowVersion: RowVersion;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        retentionUntil: Date | null;
        purgedAt: Date | null;
        searchTerm: SearchTerm;
        workspace: Workspace | null;
    }) {
        this._id = properties.id;
        this._applicationId = properties.applicationId;
        this._workspaceId = properties.workspaceId;
        this._objectId = properties.objectId;
        this._name = properties.name;
        this._namespace = properties.namespace;
        this._mimeType = properties.mimeType;
        this._extension = properties.extension;
        this._checksum = properties.checksum;
        this._metadata = properties.metadata;
        this._sizeBytes = properties.sizeBytes;
        this._status = properties.status;
        this._rowVersion = properties.rowVersion;
        this._createdAt = properties.createdAt;
        this._updatedAt = properties.updatedAt;
        this._deletedAt = properties.deletedAt;
        this._retentionUntil = properties.retentionUntil;
        this._purgedAt = properties.purgedAt;
        this._searchTerm = properties.searchTerm;
        this._workspace = properties.workspace;
    }

    static create(
        properties: {
            id?: Id;
            objectId?: ObjectId;
            applicationId: ApplicationId;
            workspaceId: WorkspaceId;
            name: Name;
            namespace: Namespace;
            mimeType: MimeType;
            extension: Extension;
            checksum: Checksum;
            metadata: Metadata;
            sizeBytes: SizeBytes;
            status?: Status;
        },
        dependencies: {
            idGenerator: IdGeneratorPort;
            utcDateService: UtcDatePort;
            fileNameGenerator: FileNamePort;
        }
    ): File {
        const now = dependencies.utcDateService.now();

        return new File({
            ...properties,
            id: properties.id ?? Id.generate(dependencies.idGenerator),
            objectId: properties.objectId ?? ObjectId.generate(dependencies.fileNameGenerator),
            status: properties.status ?? Status.from(FILE_STATUS.PENDING),
            rowVersion: RowVersion.initialize(),
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            retentionUntil: null,
            purgedAt: null,
            searchTerm: SearchTerm.generate(
                properties.name,
                properties.namespace,
                properties.mimeType,
                properties.extension
            ),
            workspace: null,
        });
    }

    static from(properties: {
        id: Id;
        applicationId: ApplicationId;
        workspaceId: WorkspaceId;
        objectId: ObjectId;
        name: Name;
        namespace: Namespace;
        mimeType: MimeType;
        extension: Extension;
        checksum: Checksum;
        metadata: Metadata;
        sizeBytes: SizeBytes;
        status: Status;
        rowVersion: RowVersion;
        createdAt: Date;
        updatedAt: Date;
        deletedAt: Date | null;
        retentionUntil: Date | null;
        purgedAt: Date | null;
        searchTerm: SearchTerm;
        workspace: Workspace | null;
    }): File {
        return new File(properties);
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

    get objectId(): ObjectId {
        return this._objectId;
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

    get checksum(): Checksum {
        return this._checksum;
    }

    get metadata(): Metadata {
        return this._metadata;
    }

    get sizeBytes(): SizeBytes {
        return this._sizeBytes;
    }

    get status(): Status {
        return this._status;
    }

    get rowVersion(): RowVersion {
        return this._rowVersion;
    }

    get createdAt(): Date {
        return this._createdAt;
    }

    get updatedAt(): Date {
        return this._updatedAt;
    }

    get deletedAt(): Date | null {
        return this._deletedAt;
    }

    get retentionUntil(): Date | null {
        return this._retentionUntil;
    }

    get purgedAt(): Date | null {
        return this._purgedAt;
    }

    get searchTerm(): SearchTerm {
        return this._searchTerm;
    }

    get workspace(): Workspace | null {
        return this._workspace;
    }

    isAvailable(): boolean {
        return this._status.value === FILE_STATUS.READY;
    }

    isSoftDeleted(utcDateService: UtcDatePort): boolean {
        return (
            this._status.value === FILE_STATUS.DELETED &&
            this._deletedAt !== null &&
            this._retentionUntil !== null &&
            utcDateService.now() < this._retentionUntil &&
            this._purgedAt === null
        );
    }

    isPurged(): boolean {
        return this._status.value === FILE_STATUS.DELETED && this._purgedAt !== null;
    }

    updateDetails(
        { name, namespace, metadata }: { name?: Name; namespace?: Namespace; metadata?: Metadata },
        { utcDateService }: { utcDateService: UtcDatePort }
    ): void {
        this._name = name ?? this._name;
        this._namespace = namespace ?? this._namespace;
        this._metadata = metadata ?? this._metadata;
        if (name !== undefined || namespace !== undefined) {
            this._searchTerm = SearchTerm.generate(
                this._name,
                this._namespace,
                this._mimeType,
                this._extension
            );
        }
        this._updatedAt = utcDateService.now();
    }

    changeWorkspace(workspaceId: WorkspaceId, dependencies: { utcDateService: UtcDatePort }) {
        this._workspaceId = workspaceId;
        this._updatedAt = dependencies.utcDateService.now();
    }
}
