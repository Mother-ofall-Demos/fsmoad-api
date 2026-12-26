import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { ChunkObjectId } from './chunk-object-id.vo.ts';

describe('ChunkObjectId', () => {
    const uuid = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

    test.each([`${uuid}/upload-0000000001.part`, `${uuid.toUpperCase()}/upload-1234567890.part`])(
        'preserves a valid chunk object ID (%s)',
        (value) => {
            // ARRANGE
            // ACT
            const actual = ChunkObjectId.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(ChunkObjectId.from(value).value).toBe(value);
        }
    );

    test.each([
        '',
        'invalid-uuid/upload-0000000001.part',
        `prefix/${uuid}/upload-0000000001.part`,
        `${uuid}/chunk-0000000001.part`,
        `${uuid}/upload-000000001.part`,
        `${uuid}/upload-00000000001.part`,
        `${uuid}/upload-000000000a.part`,
        `${uuid}/upload-0000000001.tmp`,
    ])('rejects a malformed chunk object ID (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = ChunkObjectId.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => ChunkObjectId.from(value)).toThrow(DomainError);
    });
});
