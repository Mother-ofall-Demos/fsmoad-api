import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { SizeBytes } from './size-bytes.vo.ts';

describe('File SizeBytes', () => {
    test.each([0n, 1n, 9_007_199_254_740_993n])(
        'preserves nonnegative bigint sizes: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = SizeBytes.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const size = SizeBytes.from(value);
            expect(size.value).toBe(value);
            expect(size.equals(SizeBytes.from(value))).toBe(true);
        }
    );

    test.each([-1n, -999n])('rejects negative sizes: %s', (value) => {
        // ARRANGE
        // ACT
        const actual = SizeBytes.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => SizeBytes.from(value)).toThrow(DomainError);
    });
});
