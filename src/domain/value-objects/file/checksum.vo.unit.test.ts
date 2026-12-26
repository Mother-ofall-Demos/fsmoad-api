import { describe, expect, test } from 'vitest';

import { DomainError } from '../../errors/domain.error.ts';
import { Checksum } from './checksum.vo.ts';

describe('File Checksum', () => {
    test.each(['a'.repeat(64), '0123456789abcdef'.repeat(4), 'ABCDEF'.repeat(10) + '1234'])(
        'accepts and preserves a 64-character hexadecimal checksum',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Checksum.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const checksum = Checksum.from(value);
            expect(checksum.value).toBe(value);
            expect(checksum.equals(Checksum.from(value))).toBe(true);
            expect(checksum.equals(Checksum.from('0'.repeat(64)))).toBe(false);
        }
    );

    test.each(['', 'a'.repeat(63), 'a'.repeat(65), 'g'.repeat(64), `${'a'.repeat(64)}\n`])(
        'rejects an invalid checksum',
        (value) => {
            // ARRANGE
            // ACT
            const actual = Checksum.isValid(value);

            // ASSERT
            expect(actual).toBe(false);
            expect(() => Checksum.from(value)).toThrow(DomainError);
        }
    );
});
