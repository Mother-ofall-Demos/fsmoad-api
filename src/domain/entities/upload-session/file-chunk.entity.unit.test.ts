import { describe, expect, test, vi } from 'vitest';

import {
    createUploadSessionFileChunk,
    createUploadSessionFileChunkProperties,
} from '../../../../test/helpers/factories/upload-session.helper.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../types/upload-session/file-chunk-status.types.ts';
import { Id as ChunkId } from '../../value-objects/upload-session/chunk-id.vo.ts';
import { ChunkObjectId } from '../../value-objects/upload-session/chunk-object-id.vo.ts';
import { FileChunkStatus } from '../../value-objects/upload-session/chunk-status.vo.ts';
import { InitialByte } from '../../value-objects/upload-session/initial-byte.vo.ts';
import { LastByte } from '../../value-objects/upload-session/last-byte.vo.ts';
import { PartSign } from '../../value-objects/upload-session/part-sign.vo.ts';
import { Id as SessionId } from '../../value-objects/upload-session/session-id.vo.ts';
import { TotalCommittedOffset } from '../../value-objects/upload-session/total-committed-offset.vo.ts';
import { UpdateSessionFileChunk } from './file-chunk.entity.ts';

describe('UpdateSessionFileChunk', () => {
    const chunkId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const sessionId = 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9';
    const createdAt = new Date('2026-11-10T10:00:00.000Z');
    const properties = {
        uploadId: SessionId.from(sessionId),
        partSign: PartSign.from(2),
        initialByte: InitialByte.from(1024n),
        lastByte: LastByte.from(2047n),
        status: FileChunkStatus.from(UPLOAD_SESSION_CHUNK_STATUS.CREATED),
        objectId: ChunkObjectId.from(`${sessionId}/upload-0000000002.part`),
    };

    test('creates a chunk with a generated ID, timestamp, zero committed offset, and no completion time', () => {
        // ARRANGE
        const generate = vi.fn(() => chunkId.toUpperCase());
        const now = vi.fn(() => createdAt);
        // ACT
        const chunk = UpdateSessionFileChunk.create(properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(chunk.id).toBeInstanceOf(ChunkId);
        expect(chunk).toMatchObject({
            id: {
                value: chunkId,
            },
            totalCommittedOffset: {
                value: 0n,
            },
        });
        expect(chunk).toMatchObject({ ...properties, createdAt, completedAt: null });
        expect(chunk.totalCommittedOffset).toBeInstanceOf(TotalCommittedOffset);
    });

    test('ignores a committed offset passed to create and starts at zero', () => {
        // ARRANGE
        const withCommittedOffset = {
            ...properties,
            totalCommittedOffset: TotalCommittedOffset.from(512n),
        };
        // ACT
        const chunk = UpdateSessionFileChunk.create(withCommittedOffset, {
            idGenerator: { generate: () => chunkId },
            utcDateService: { now: () => createdAt },
        });

        // ASSERT
        expect(chunk.totalCommittedOffset.value).toBe(0n);
    });

    test('rehydrates a completed chunk with its persisted properties', () => {
        // ARRANGE
        const persisted = createUploadSessionFileChunkProperties({
            id: chunkId,
            uploadId: sessionId,
            partSign: 2,
            initialByte: '1024',
            lastByte: '2047',
            objectId: `${sessionId}/upload-0000000002.part`,
            status: UPLOAD_SESSION_CHUNK_STATUS.COMPLETED,
            totalCommittedOffset: '1024',
            createdAt,
            completedAt: new Date('2026-11-10T10:01:00.000Z'),
        });

        // ACT
        const chunk = UpdateSessionFileChunk.from(persisted);

        // ASSERT
        expect(chunk).toMatchObject(persisted);
    });

    test('completes the exclusive byte range and records its timestamp', () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk({
            initialByte: '1024',
            lastByte: '2047',
            createdAt,
        });
        const completedAt = new Date('2026-11-10T10:01:00.000Z');

        // ACT
        chunk.complete({ now: () => completedAt });

        // ASSERT
        expect(chunk).toMatchObject({
            status: {
                value: UPLOAD_SESSION_CHUNK_STATUS.COMPLETED,
            },
            totalCommittedOffset: {
                value: 1023n,
            },
            completedAt,
            createdAt,
        });
    });

    test('rejects an invalid generated chunk ID', () => {
        // ARRANGE
        // ACT
        const act = UpdateSessionFileChunk.create.bind(UpdateSessionFileChunk, properties, {
            idGenerator: { generate: () => 'invalid' },
            utcDateService: { now: () => createdAt },
        });

        // ASSERT
        expect(act).toThrow(DomainError);
    });
});
