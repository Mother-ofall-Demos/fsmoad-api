import { describe, expect, test } from 'vitest';

import { createUploadSessionFileChunkRecord } from '../../../../test/helpers/factories/upload-session.helper.ts';
import { UploadSessionFileChunkSchema } from './file-chunk.schema.ts';

describe('UploadSessionFileChunkSchema', () => {
    test('parses PostgreSQL numeric columns and accepts a single-byte range', () => {
        // ARRANGE
        const record = createUploadSessionFileChunkRecord({
            partSign: '9007199254740991',
            initialByte: '9007199254740993',
            lastByte: '9007199254740993',
            totalCommittedOffset: '9007199254740993',
        });
        // ACT
        const actual = UploadSessionFileChunkSchema.parse(record);

        // ASSERT
        expect(actual).toEqual({
            ...record,
            partSign: Number.MAX_SAFE_INTEGER,
            initialByte: 9_007_199_254_740_993n,
            lastByte: 9_007_199_254_740_993n,
            totalCommittedOffset: 9_007_199_254_740_993n,
        });
    });

    test.each([
        { partSign: '0' },
        { partSign: '9007199254740992' },
        { initialByte: '-1' },
        { initialByte: '9007199254740995' },
        { lastByte: '9007199254740993.5' },
        { totalCommittedOffset: '-1' },
        { totalCommittedOffset: '1.5' },
        { totalCommittedOffset: undefined },
        { status: 'expired' },
        { objectId: 'invalid' },
        { completedAt: new Date(Number.NaN) },
    ])('rejects invalid persistence values (%o)', (override) => {
        // ARRANGE
        // ACT
        const actual = UploadSessionFileChunkSchema.safeParse({
            ...createUploadSessionFileChunkRecord(),
            ...override,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
