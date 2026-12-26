import { describe, expect, test } from 'vitest';

import { createUploadSessionFileChunk } from '../../../../test/helpers/factories/upload-session.helper.ts';
import { toUploadSessionFileChunkDTO } from './file-chunk.dto.ts';

describe('toUploadSessionFileChunkDTO', () => {
    test('projects a chunk with exact byte offsets and a nullable completion time', () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk();
        // ACT
        const actual = toUploadSessionFileChunkDTO(chunk);

        // ASSERT
        expect(actual).toEqual({
            id: chunk.id.value,
            partSign: 1,
            initialByte: '9007199254740993',
            lastByte: '9007199254740994',
            totalCommittedOffset: '0',
            status: 'created',
            createdAt: '2026-11-10T10:01:00.000Z',
            completedAt: null,
        });
    });

    test('serializes the committed offset as an exact decimal string', () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk({
            totalCommittedOffset: 9_007_199_254_740_993n,
        });
        // ACT
        const actual = toUploadSessionFileChunkDTO(chunk);

        // ASSERT
        expect(actual).toMatchObject({
            totalCommittedOffset: '9007199254740993',
        });
    });

    test('serializes the completion timestamp as UTC', () => {
        // ARRANGE
        const chunk = createUploadSessionFileChunk({
            status: 'completed',
            completedAt: new Date('2026-11-10T12:02:00.123+02:00'),
        });
        // ACT
        const actual = toUploadSessionFileChunkDTO(chunk);

        // ASSERT
        expect(actual).toMatchObject({
            status: 'completed',
            completedAt: '2026-11-10T10:02:00.123Z',
        });
    });
});
