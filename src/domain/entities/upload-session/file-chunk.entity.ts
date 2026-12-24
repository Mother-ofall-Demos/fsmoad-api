import { DEFAULT_FILE_CHUNK_TOTAL_COMMITTED_OFFSET } from '../../constants/upload-session.constants.ts';
import type { IdGeneratorPort } from '../../ports/id-generator.port.ts';
import type { UtcDatePort } from '../../ports/utc-date.port.ts';
import type Entity from '../../shared/entity.base.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../types/upload-session/file-chunk-status.types.ts';
import { Id } from '../../value-objects/upload-session/chunk-id.vo.ts';
import type { ChunkObjectId } from '../../value-objects/upload-session/chunk-object-id.vo.ts';
import { FileChunkStatus } from '../../value-objects/upload-session/chunk-status.vo.ts';
import type { InitialByte } from '../../value-objects/upload-session/initial-byte.vo.ts';
import type { LastByte } from '../../value-objects/upload-session/last-byte.vo.ts';
import type { PartSign } from '../../value-objects/upload-session/part-sign.vo.ts';
import type { Id as UploadId } from '../../value-objects/upload-session/session-id.vo.ts';
import { TotalCommittedOffset } from '../../value-objects/upload-session/total-committed-offset.vo.ts';

export class UpdateSessionFileChunk implements Entity {
    private readonly _id: Id;
    private readonly _uploadId: UploadId;
    private readonly _partSign: PartSign;
    private readonly _initialByte: InitialByte;
    private readonly _lastByte: LastByte;
    private _status: FileChunkStatus;
    private _totalCommittedOffset: TotalCommittedOffset;
    private readonly _objectId: ChunkObjectId;
    private readonly _createdAt: Date;
    private _completedAt: Date | null;

    private constructor(properties: {
        id: Id;
        uploadId: UploadId;
        partSign: PartSign;
        initialByte: InitialByte;
        lastByte: LastByte;
        status: FileChunkStatus;
        totalCommittedOffset: TotalCommittedOffset;
        objectId: ChunkObjectId;
        createdAt: Date;
        completedAt: Date | null;
    }) {
        this._id = properties.id;
        this._uploadId = properties.uploadId;
        this._partSign = properties.partSign;
        this._initialByte = properties.initialByte;
        this._lastByte = properties.lastByte;
        this._status = properties.status;
        this._totalCommittedOffset = properties.totalCommittedOffset;
        this._objectId = properties.objectId;
        this._createdAt = properties.createdAt;
        this._completedAt = properties.completedAt;
    }

    static create(
        properties: {
            uploadId: UploadId;
            partSign: PartSign;
            initialByte: InitialByte;
            lastByte: LastByte;
            objectId: ChunkObjectId;
        },
        dependencies: { idGenerator: IdGeneratorPort; utcDateService: UtcDatePort }
    ): UpdateSessionFileChunk {
        return new UpdateSessionFileChunk({
            id: Id.generate(dependencies.idGenerator),
            ...properties,
            status: FileChunkStatus.from(UPLOAD_SESSION_CHUNK_STATUS.CREATED),
            totalCommittedOffset: TotalCommittedOffset.from(
                DEFAULT_FILE_CHUNK_TOTAL_COMMITTED_OFFSET
            ),
            createdAt: dependencies.utcDateService.now(),
            completedAt: null,
        });
    }

    static from(properties: {
        id: Id;
        uploadId: UploadId;
        partSign: PartSign;
        initialByte: InitialByte;
        lastByte: LastByte;
        status: FileChunkStatus;
        totalCommittedOffset: TotalCommittedOffset;
        objectId: ChunkObjectId;
        createdAt: Date;
        completedAt: Date | null;
    }): UpdateSessionFileChunk {
        return new UpdateSessionFileChunk(properties);
    }

    get id(): Id {
        return this._id;
    }

    get uploadId(): UploadId {
        return this._uploadId;
    }

    get partSign(): PartSign {
        return this._partSign;
    }

    get initialByte(): InitialByte {
        return this._initialByte;
    }

    get lastByte(): LastByte {
        return this._lastByte;
    }

    get status(): FileChunkStatus {
        return this._status;
    }

    get totalCommittedOffset(): TotalCommittedOffset {
        return this._totalCommittedOffset;
    }

    get objectId(): ChunkObjectId {
        return this._objectId;
    }

    get createdAt(): Date {
        return this._createdAt;
    }

    get completedAt(): Date | null {
        return this._completedAt;
    }

    complete(utcDateService: UtcDatePort): void {
        this._totalCommittedOffset = TotalCommittedOffset.from(
            this._lastByte.value - this._initialByte.value
        );
        this._status = FileChunkStatus.from(UPLOAD_SESSION_CHUNK_STATUS.COMPLETED);
        this._completedAt = utcDateService.now();
    }
}
