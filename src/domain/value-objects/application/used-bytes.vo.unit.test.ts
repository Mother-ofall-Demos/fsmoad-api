import { describe, expect, test } from 'vitest';

import { APPLICATION_MAX_BYTES } from '../../constants/application.constants.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { UsedBytes } from './used-bytes.vo.ts';

describe('Application UsedBytes', () => {
    test.each([0, 0n, '0', 42, 42n, '42', '9007199254740993', APPLICATION_MAX_BYTES])(
        'normalizes a valid byte count (%s) to an exact bigint',
        (value) => {
            // ARRANGE
            // ACT
            const actual = UsedBytes.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const bytes = UsedBytes.from(value);
            expect(bytes.value).toBe(BigInt(value));
            expect(bytes.equals(UsedBytes.from(BigInt(value)))).toBe(true);
        }
    );

    test.each([
        -1,
        -1n,
        0.5,
        Number.MAX_SAFE_INTEGER + 1,
        Number.NaN,
        Number.POSITIVE_INFINITY,
        '',
        ' ',
        '-1',
        '1.5',
        'invalid',
        APPLICATION_MAX_BYTES + 1n,
    ])('rejects an invalid or out-of-range byte count (%s)', (value) => {
        // ARRANGE
        // ACT
        const actual = UsedBytes.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => UsedBytes.from(value)).toThrow(DomainError);
    });
});
