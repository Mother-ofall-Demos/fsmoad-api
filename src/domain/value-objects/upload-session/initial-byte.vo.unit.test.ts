import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { InitialByte } from './initial-byte.vo.ts';

describe('InitialByte', () => {
    test.each([0n, 1n, 9_007_199_254_740_993n])(
        'preserves a nonnegative bigint offset (%s)',
        (value) => {
            // ARRANGE
            // ACT
            const actual = InitialByte.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(InitialByte.from(value).value).toBe(value);
        }
    );

    test.each([-1n, 1, '1'])('rejects an invalid offset (%o)', (value) => {
        // ARRANGE
        const offset = value as bigint;
        // ACT
        const actual = InitialByte.isValid(offset);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => InitialByte.from(offset)).toThrow(DomainError);
    });
});
