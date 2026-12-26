import { describe, expect, test } from 'vitest';

import { splitByteRanges } from './byte-ranges.ts';

describe('splitByteRanges', () => {
    test('splits the requested example into five contiguous ranges', () => {
        // ARRANGE
        // ACT
        const actual = splitByteRanges(23_068_672n, 5_242_880n);

        // ASSERT
        expect(actual).toEqual([
            { start: 0n, end: 5_242_880n },
            { start: 5_242_880n, end: 10_485_760n },
            { start: 10_485_760n, end: 15_728_640n },
            { start: 15_728_640n, end: 20_971_520n },
            { start: 20_971_520n, end: 23_068_672n },
        ]);
    });

    test('returns no ranges for a zero total size', () => {
        // ARRANGE
        // ACT
        const actual = splitByteRanges(0n, 5n);

        // ASSERT
        expect(actual).toEqual([]);
    });

    test.each([3n, 5n])(
        'returns one range when the total size %s does not exceed the maximum',
        (totalSizeBytes) => {
            // ARRANGE
            // ACT
            const actual = splitByteRanges(totalSizeBytes, 5n);

            // ASSERT
            expect(actual).toEqual([{ start: 0n, end: totalSizeBytes }]);
        }
    );

    test('does not append an empty range for an exact multiple of the maximum', () => {
        // ARRANGE
        // ACT
        const actual = splitByteRanges(10n, 5n);

        // ASSERT
        expect(actual).toEqual([
            { start: 0n, end: 5n },
            { start: 5n, end: 10n },
        ]);
    });

    test('supports a maximum size of one byte', () => {
        // ARRANGE
        // ACT
        const actual = splitByteRanges(3n, 1n);

        // ASSERT
        expect(actual).toEqual([
            { start: 0n, end: 1n },
            { start: 1n, end: 2n },
            { start: 2n, end: 3n },
        ]);
    });

    test('preserves bigint precision above the safe integer limit', () => {
        // ARRANGE
        // ACT
        const actual = splitByteRanges(9_007_199_254_740_995n, 9_007_199_254_740_993n);

        // ASSERT
        expect(actual).toEqual([
            { start: 0n, end: 9_007_199_254_740_993n },
            { start: 9_007_199_254_740_993n, end: 9_007_199_254_740_995n },
        ]);
    });

    test('rejects a negative total size', () => {
        // ARRANGE
        // ACT
        const act = splitByteRanges.bind(undefined, -1n, 5n);

        // ASSERT
        expect(act).toThrow(RangeError);
    });

    test.each([
        [0n, 0n],
        [1n, 0n],
        [0n, -1n],
        [1n, -1n],
    ])('rejects a total size of %s with a nonpositive maximum size of %s', (total, maximum) => {
        // ARRANGE
        // ACT
        const act = splitByteRanges.bind(undefined, total, maximum);

        // ASSERT
        expect(act).toThrow(RangeError);
    });
});
