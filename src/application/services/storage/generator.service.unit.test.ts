import { describe, expect, test } from 'vitest';

import { Id } from '../../../domain/value-objects/id.vo.ts';
import { StorageGeneratorService } from './generator.service.ts';

describe('StorageGeneratorService', () => {
    const service = new StorageGeneratorService();

    test('generates a fresh valid UUID for each object', () => {
        // ARRANGE
        const first = service.generateObjectId();
        const second = service.generateObjectId();

        // ACT
        const actual = Id.isValid(first);

        // ASSERT
        expect(actual).toBe(true);
        expect(Id.isValid(second)).toBe(true);
        expect(second).not.toBe(first);
    });

    test('combines the object ID and file ID in storage name order', () => {
        // ARRANGE
        const objectId = '550e8400-e29b-41d4-a716-446655440000';
        const fileId = '018fe618-6036-7e30-832a-fc1f45d61d7d';

        // ACT
        const actual = service.generateFinalSystemObjectId(objectId, fileId);

        // ASSERT
        expect(actual).toBe(`${objectId}_${fileId}`);
    });

    test.each([
        {
            name: 'binary',
            file: Buffer.from([0x00, 0xff, 0x80, 0x01]),
            checksum: '6509423fd9da5c225d2f8619ffae394b40f9f7686fee55a38c54b1424ac65f46',
        },
        {
            name: 'empty',
            file: Buffer.alloc(0),
            checksum: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
        },
    ])('returns the expected SHA-256 hex digest for a $name buffer', ({ file, checksum }) => {
        // ARRANGE
        // ACT
        const actual = service.generateFileChecksum(file);

        // ASSERT
        expect(actual).toBe(checksum);
    });

    test.each([
        { partRow: 1, expected: 'upload-0000000001.part' },
        { partRow: 42, expected: 'upload-0000000042.part' },
        { partRow: 999_999_999, expected: 'upload-0999999999.part' },
        { partRow: 1_000_000_000, expected: 'upload-1000000000.part' },
        { partRow: 10_000_000_000, expected: 'upload-10000000000.part' },
    ])('formats stage part $partRow as $expected', ({ partRow, expected }) => {
        // ARRANGE
        // ACT
        const actual = service.generateFileStagePartName(partRow);

        // ASSERT
        expect(actual).toBe(expected);
    });

    test('joins the upload ID and staged part name with a slash', () => {
        // ARRANGE
        const uploadId = '550e8400-e29b-41d4-a716-446655440000';
        const partStageName = 'upload-0000000042.part';

        // ACT
        const actual = service.generateFileStagePartObjectId(uploadId, partStageName);

        // ASSERT
        expect(actual).toBe(`${uploadId}/${partStageName}`);
    });

    test('names the merged temporary file using the upload ID', () => {
        // ARRANGE
        const uploadId = '550e8400-e29b-41d4-a716-446655440000';

        // ACT
        const actual = service.generateFileMergedName(uploadId);

        // ASSERT
        expect(actual).toBe(`merged-${uploadId}.tmp`);
    });
});
