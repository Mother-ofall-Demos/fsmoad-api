import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { LastByte } from './last-byte.vo.ts';

describe('LastByte', () => {
    test.each([0n, 1n, 9_007_199_254_740_993n])(
        'preserves a nonnegative bigint offset (%s)',
        (value) => {
            // ARRANGE
            // ACT
            const actual = LastByte.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(LastByte.from(value).value).toBe(value);
        }
    );

    test.each([-1n, 1, '1'])('rejects an invalid offset (%o)', (value) => {
        // ARRANGE
        const offset = value as bigint;
        // ACT
        const actual = LastByte.isValid(offset);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => LastByte.from(offset)).toThrow(DomainError);
    });
});
