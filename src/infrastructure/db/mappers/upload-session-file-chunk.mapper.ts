import { UpdateSessionFileChunk } from '../../../domain/entities/upload-session/file-chunk.entity.ts';
import {
    type UploadSessionFileChunkDTOData,
    type UploadSessionFileChunkRecord,
    UploadSessionFileChunkSchema,
} from '../../../domain/schemas/upload-session/file-chunk.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id as ChunkId } from '../../../domain/value-objects/upload-session/chunk-id.vo.ts';
import { ChunkObjectId } from '../../../domain/value-objects/upload-session/chunk-object-id.vo.ts';
import { FileChunkStatus } from '../../../domain/value-objects/upload-session/chunk-status.vo.ts';
import { InitialByte } from '../../../domain/value-objects/upload-session/initial-byte.vo.ts';
import { LastByte } from '../../../domain/value-objects/upload-session/last-byte.vo.ts';
import { PartSign } from '../../../domain/value-objects/upload-session/part-sign.vo.ts';
import { Id as SessionId } from '../../../domain/value-objects/upload-session/session-id.vo.ts';
import { TotalCommittedOffset } from '../../../domain/value-objects/upload-session/total-committed-offset.vo.ts';

export function createUploadSessionFileChunkMapper(
    toDTO: (chunk: UpdateSessionFileChunk) => UploadSessionFileChunkDTOData
): EntityMapper<
    UpdateSessionFileChunk,
    UploadSessionFileChunkRecord,
    UploadSessionFileChunkDTOData
> {
    return {
        toDomain(record) {
            const parsed = UploadSessionFileChunkSchema.parse(record);
            return UpdateSessionFileChunk.from({
                id: ChunkId.from(parsed.id),
                uploadId: SessionId.from(parsed.uploadId),
                partSign: PartSign.from(parsed.partSign),
                initialByte: InitialByte.from(parsed.initialByte),
                lastByte: LastByte.from(parsed.lastByte),
                status: FileChunkStatus.from(parsed.status),
                totalCommittedOffset: TotalCommittedOffset.from(parsed.totalCommittedOffset),
                objectId: ChunkObjectId.from(parsed.objectId),
                createdAt: new Date(parsed.createdAt),
                completedAt: parsed.completedAt === null ? null : new Date(parsed.completedAt),
            });
        },
        toPersistence(chunk) {
            const record = UploadSessionFileChunkSchema.parse({
                id: chunk.id.value,
                uploadId: chunk.uploadId.value,
                partSign: chunk.partSign.value,
                initialByte: chunk.initialByte.value,
                lastByte: chunk.lastByte.value,
                status: chunk.status.value,
                totalCommittedOffset: chunk.totalCommittedOffset.value,
                objectId: chunk.objectId.value,
                createdAt: chunk.createdAt,
                completedAt: chunk.completedAt,
            });
            return {
                ...record,
                initialByte: record.initialByte.toString(),
                lastByte: record.lastByte.toString(),
                totalCommittedOffset: record.totalCommittedOffset.toString(),
            };
        },
        toDTO,
    };
}
