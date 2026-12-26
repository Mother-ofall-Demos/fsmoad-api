import { describe, expect, test } from 'vitest';

import {
    createUploadSessionFileChunk,
    createUploadSessionFileChunkRecord,
} from '../../../../test/helpers/factories/upload-session.helper.ts';
import { toUploadSessionFileChunkDTO } from '../../../application/dtos/upload-session/file-chunk.dto.ts';
import { createUploadSessionFileChunkMapper } from './upload-session-file-chunk.mapper.ts';

describe('upload session file chunk mapper', () => {
    const toDTO = toUploadSessionFileChunkDTO;
    const mapper = createUploadSessionFileChunkMapper(toDTO);

    test('round trips a new chunk with exact byte offsets', () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk();
        // ACT
        const record = mapper.toPersistence(chunk);
        // ASSERT
        expect(record).toEqual(createUploadSessionFileChunkRecord());
        expect(mapper.toDomain({ ...record, partSign: '1' })).toEqual(chunk);
        expect(mapper.toDTO(chunk)).toEqual(toUploadSessionFileChunkDTO(chunk));
    });

    test('round trips a completed chunk and accepts native bigint offsets', () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk({
            status: 'completed',
            totalCommittedOffset: '9007199254740993',
            completedAt: new Date('2026-11-10T10:02:00.000Z'),
        });
        const record = mapper.toPersistence(chunk);
        // ACT
        const actual = mapper.toDomain({
            ...record,
            initialByte: chunk.initialByte.value,
            lastByte: chunk.lastByte.value,
            totalCommittedOffset: chunk.totalCommittedOffset.value,
        });

        // ASSERT
        expect(actual).toEqual(chunk);
        expect(record.totalCommittedOffset).toBe('9007199254740993');
    });

    test('rejects invalid persistence records and invalid write ranges', () => {
        // ARRANGE
        // ACT
        const act = mapper.toDomain.bind(
            mapper,
            createUploadSessionFileChunkRecord({ initialByte: '1.5' })
        );

        // ASSERT
        expect(act).toThrow();
        expect(() =>
            mapper.toDomain(createUploadSessionFileChunkRecord({ totalCommittedOffset: '-1' }))
        ).toThrow();
        expect(() =>
            mapper.toPersistence(createUploadSessionFileChunk({ initialByte: 2n, lastByte: 1n }))
        ).toThrow('Last byte must be at or after the initial byte');
    });
});
