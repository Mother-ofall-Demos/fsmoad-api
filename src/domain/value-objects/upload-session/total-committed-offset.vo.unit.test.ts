import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { TotalCommittedOffset } from './total-committed-offset.vo.ts';

describe('TotalCommittedOffset', () => {
    test.each([0n, 1n, 9_007_199_254_740_993n])(
        'preserves a nonnegative bigint offset (%s)',
        (value) => {
            // ARRANGE
            // ACT
            const actual = TotalCommittedOffset.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(TotalCommittedOffset.from(value).value).toBe(value);
        }
    );

    test('compares offsets by value', () => {
        // ARRANGE
        // ACT
        const actual = TotalCommittedOffset.from(42n).equals(TotalCommittedOffset.from(42n));

        // ASSERT
        expect(actual).toBe(true);
        expect(TotalCommittedOffset.from(42n).equals(TotalCommittedOffset.from(43n))).toBe(false);
    });

    test.each([-1n, 1, '1'])('rejects an invalid offset (%o)', (value) => {
        // ARRANGE
        const offset = value as bigint;
        // ACT
        const actual = TotalCommittedOffset.isValid(offset);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => TotalCommittedOffset.from(offset)).toThrow(DomainError);
    });
});
