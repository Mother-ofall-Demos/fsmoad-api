import { describe, expect, test } from 'vitest';

import { parseByteSize } from './byte-size.ts';

describe('parseByteSize', () => {
    test.each([
        [0, 0n],
        [1024, 1024n],
        [0n, 0n],
        [9_223_372_036_854_775_807n, 9_223_372_036_854_775_807n],
        ['9007199254740993', 9_007_199_254_740_993n],
        ['10B', 10n],
        ['1KB', 1024n],
        ['10MB', 10n * 1024n ** 2n],
        ['10GB', 10n * 1024n ** 3n],
        ['2TB', 2n * 1024n ** 4n],
        ['3PB', 3n * 1024n ** 5n],
        ['4EB', 4n * 1024n ** 6n],
        [' 1.5 mib ', 1_572_864n],
        ['1KiB', 1024n],
        ['2GiB', 2n * 1024n ** 3n],
        ['2TiB', 2n * 1024n ** 4n],
        ['2PiB', 2n * 1024n ** 5n],
        ['2EiB', 2n * 1024n ** 6n],
        ['1.000B', 1n],
        ['0.5KB', 512n],
    ] as const)('parses %s as %s exact bytes', (input, bytes) => {
        // ARRANGE
        // ACT
        const actual = parseByteSize(input);

        // ASSERT
        expect(actual).toBe(bytes);
    });

    test.each([
        -1,
        -1n,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        Number.NEGATIVE_INFINITY,
        Number.MAX_SAFE_INTEGER + 1,
        1.5,
        '',
        ' ',
        '*',
        '-1MB',
        '+1KB',
        '1e3',
        '0x10',
        '1KBjunk',
        '1XB',
        '1K',
        '1,000MB',
        '.5KB',
        '1.5',
        '0.1B',
        '0.1KB',
    ])('rejects an invalid, imprecise or fractional byte size (%s)', (input) => {
        // ARRANGE
        // ACT
        const act = parseByteSize.bind(undefined, input);

        // ASSERT
        expect(act).toThrow(RangeError);
    });
});
