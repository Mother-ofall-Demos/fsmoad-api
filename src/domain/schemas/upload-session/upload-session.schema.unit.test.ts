import { describe, expect, test } from 'vitest';

import { createUploadSessionRecord } from '../../../../test/helpers/factories/upload-session.helper.ts';
import { UploadSessionSchema } from './upload-session.schema.ts';

describe('UploadSessionSchema', () => {
    test('parses the PostgreSQL total size exactly', () => {
        // ARRANGE
        const record = createUploadSessionRecord();
        // ACT
        const actual = UploadSessionSchema.parse(record);

        // ASSERT
        expect(actual).toEqual({
            ...record,
            totalSizeBytes: 9_007_199_254_740_995n,
        });
    });

    test.each([
        { totalSizeBytes: '-1' },
        { totalSizeBytes: '1.5' },
        { lastChunkUploadedId: 'invalid' },
        { status: 'pending' },
        { lastChunkUploadedAt: '2026-11-10T10:00:00.000Z' },
        { metadata: ['item'] },
        { searchTerm: '' },
        { searchTerm: null },
        { searchTerm: undefined },
    ])('rejects invalid persistence values (%o)', (override) => {
        // ARRANGE
        // ACT
        const actual = UploadSessionSchema.safeParse({
            ...createUploadSessionRecord(),
            ...override,
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
