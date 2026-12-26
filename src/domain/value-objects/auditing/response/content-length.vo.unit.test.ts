import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { SizeBytes } from '../../file/size-bytes.vo.ts';
import { ContentLength } from './content-length.vo.ts';

describe('Response ContentLength', () => {
    test.each([0n, 1n, 1024n, 9_007_199_254_740_993n, 2n ** 128n])(
        'preserves a nonnegative bigint without losing precision: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = ContentLength.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const length = ContentLength.from(value);
            expect(length).toBeInstanceOf(ContentLength);
            expect(length.value).toBe(value);
            expect(length.equals(ContentLength.from(value))).toBe(true);
        }
    );

    test.each([
        -1n,
        -999n,
        0,
        42,
        1.5,
        '0',
        '42',
        null,
        undefined,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        true,
        {},
        [],
    ])('rejects a negative length or a value that is not a bigint: %o', (value) => {
        // ARRANGE
        // ACT
        const actual = ContentLength.isValid(value as bigint);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => ContentLength.from(value as bigint)).toThrow(DomainError);
        expect(() => ContentLength.from(value as bigint)).toThrow('Invalid content length');
    });

    test('compares content lengths by value and distinguishes them from file sizes', () => {
        // ARRANGE
        const length = ContentLength.from(42n);
        // ACT
        const actual = length.equals(ContentLength.from(43n));

        // ASSERT
        expect(actual).toBe(false);
        expect(length.equals(SizeBytes.from(42n))).toBe(false);
        expect(length.equals()).toBe(false);
    });

    test('includes the exact bigint value in its string representation', () => {
        // ARRANGE
        // ACT
        const actual = ContentLength.from(9_007_199_254_740_993n).toString();

        // ASSERT
        expect(actual).toBe('ContentLength({"value":"9007199254740993"})');
    });
});
