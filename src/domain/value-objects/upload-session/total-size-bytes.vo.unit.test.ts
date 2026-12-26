import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { TotalSizeBytes } from './total-size-bytes.vo.ts';

describe('TotalSizeBytes', () => {
    test.each([0n, 1n, 9_007_199_254_740_993n])(
        'preserves a nonnegative bigint size (%s)',
        (value) => {
            // ARRANGE
            // ACT
            const actual = TotalSizeBytes.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(TotalSizeBytes.from(value).value).toBe(value);
        }
    );

    test.each([-1n, 1, '1'])('rejects an invalid size (%o)', (value) => {
        // ARRANGE
        const size = value as bigint;
        // ACT
        const actual = TotalSizeBytes.isValid(size);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => TotalSizeBytes.from(size)).toThrow(DomainError);
    });
});
