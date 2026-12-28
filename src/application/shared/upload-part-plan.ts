import { createHash } from 'node:crypto';

import { MAXIMUM_FILE_CHUNK_SIZE_BYTES } from '../../domain/constants/upload-session.constants.ts';
import { UpdateSessionFileChunk } from '../../domain/entities/upload-session/file-chunk.entity.ts';
import type { UploadSession } from '../../domain/entities/upload-session/session.entity.ts';
import type { StorageGeneratorPort } from '../../domain/ports/storage/generator.port.ts';
import { MAX_PAGE_LIMIT } from '../../domain/schemas/pagination.schema.ts';
import { createPaginatedResult, createPagination } from '../../domain/shared/pagination.ts';
import { ChunkObjectId } from '../../domain/value-objects/upload-session/chunk-object-id.vo.ts';
import { InitialByte } from '../../domain/value-objects/upload-session/initial-byte.vo.ts';
import { LastByte } from '../../domain/value-objects/upload-session/last-byte.vo.ts';
import { PartSign } from '../../domain/value-objects/upload-session/part-sign.vo.ts';

const partSize = BigInt(MAXIMUM_FILE_CHUNK_SIZE_BYTES);

export function uploadPartCount(sizeBytes: bigint): number {
    // The part count for a signed BIGINT byte quota fits exactly in a safe integer.
    return Number((sizeBytes + partSize - 1n) / partSize);
}

/** UUIDv8 with an upload-specific prefix and the part number in the last 48 bits. */
function partId(uploadId: string, partNumber: number): string {
    const prefix = createHash('sha256').update(uploadId).digest('hex');
    const suffix = partNumber.toString(16).padStart(12, '0');
    return `${prefix.slice(0, 8)}-${prefix.slice(8, 12)}-8${prefix.slice(13, 16)}-8${prefix.slice(17, 20)}-${suffix}`;
}

export function plannedPartNumber(
    upload: UploadSession,
    identifier: { partNumber?: number; partId?: string; partOffset?: bigint }
): number | null {
    let number = identifier.partNumber;
    if (identifier.partId !== undefined) {
        number = Number.parseInt(identifier.partId.slice(-12), 16);
        if (partId(upload.id.value, number) !== identifier.partId) return null;
    }
    if (identifier.partOffset !== undefined) {
        if (identifier.partOffset % partSize !== 0n) return null;
        number = Number(identifier.partOffset / partSize) + 1;
    }
    if (
        number === undefined ||
        number <= MAX_PAGE_LIMIT ||
        number > uploadPartCount(upload.totalSizeBytes.value)
    )
        return null;
    return number;
}

export function plannedPart(
    upload: UploadSession,
    partNumber: number,
    generator: StorageGeneratorPort
) {
    const start = BigInt(partNumber - 1) * partSize;
    let end = start + partSize;
    if (end > upload.totalSizeBytes.value) end = upload.totalSizeBytes.value;
    return UpdateSessionFileChunk.create(
        {
            uploadId: upload.id,
            partSign: PartSign.from(partNumber),
            initialByte: InitialByte.from(start),
            lastByte: LastByte.from(end),
            objectId: ChunkObjectId.from(
                generator.generateFileStagePartObjectId(
                    upload.id.value,
                    generator.generateFileStagePartName(partNumber)
                )
            ),
        },
        {
            idGenerator: { generate: () => partId(upload.id.value, partNumber) },
            utcDateService: { now: () => upload.createdAt },
        }
    );
}

export function plannedPartPage(
    upload: UploadSession,
    page: number,
    generator: StorageGeneratorPort,
    stored: UpdateSessionFileChunk[]
) {
    const pagination = createPagination({ page, limit: MAX_PAGE_LIMIT });
    const count = uploadPartCount(upload.totalSizeBytes.value);
    const byNumber = new Map(stored.map((part) => [part.partSign.value, part]));
    const parts: UpdateSessionFileChunk[] = [];
    for (
        let number = pagination.offset + 1;
        number <= Math.min(count, pagination.offset + pagination.limit);
        number++
    ) {
        parts.push(byNumber.get(number) ?? plannedPart(upload, number, generator));
    }
    return createPaginatedResult(parts, count, pagination);
}
