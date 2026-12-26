import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { PartSign } from './part-sign.vo.ts';

describe('PartSign', () => {
    test.each([1, 2, Number.MAX_SAFE_INTEGER])('accepts a positive safe integer (%s)', (value) => {
        // ARRANGE
        // ACT
        const actual = PartSign.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(PartSign.from(value).value).toBe(value);
    });

    test.each([0, -1, 1.5, Number.MAX_SAFE_INTEGER + 1, Number.NaN, Number.POSITIVE_INFINITY, '1'])(
        'rejects an invalid part sign (%o)',
        (value) => {
            // ARRANGE
            const partSign = value as number;
            // ACT
            const actual = PartSign.isValid(partSign);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => PartSign.from(partSign)).toThrow(DomainError);
        }
    );
});
