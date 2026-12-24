import type { UpdateSessionFileChunk } from '../../../domain/entities/upload-session/file-chunk.entity.ts';
import {
    type UploadSessionFileChunkDTOData,
    UploadSessionFileChunkDTOSchema,
} from '../../../domain/schemas/upload-session/file-chunk.schema.ts';

export type UploadSessionFileChunkDTO = UploadSessionFileChunkDTOData;

export function toUploadSessionFileChunkDTO(
    chunk: UpdateSessionFileChunk
): UploadSessionFileChunkDTO {
    return UploadSessionFileChunkDTOSchema.parse({
        id: chunk.id.value,
        partSign: chunk.partSign.value,
        initialByte: chunk.initialByte.value.toString(),
        lastByte: chunk.lastByte.value.toString(),
        totalCommittedOffset: chunk.totalCommittedOffset.value.toString(),
        status: chunk.status.value,
        createdAt: chunk.createdAt.toISOString(),
        completedAt: chunk.completedAt?.toISOString() ?? null,
    });
}
