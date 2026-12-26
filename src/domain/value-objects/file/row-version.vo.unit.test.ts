import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { RowVersion } from './row-version.vo.ts';

describe('File RowVersion', () => {
    test('initializes the row version to one', () => {
        // ARRANGE
        // ACT
        const actual = RowVersion.initialize().value;

        // ASSERT
        expect(actual).toBe(1n);
        expect(RowVersion.initialize().equals(RowVersion.from(1n))).toBe(true);
    });

    test.each([0n, 1n, 9_007_199_254_740_993n])(
        'accepts nonnegative bigint versions: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = RowVersion.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            expect(RowVersion.from(value).value).toBe(value);
        }
    );

    test.each([-1n, -999n])('rejects negative versions: %s', (value) => {
        // ARRANGE
        // ACT
        const actual = RowVersion.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => RowVersion.from(value)).toThrow(DomainError);
    });
});
