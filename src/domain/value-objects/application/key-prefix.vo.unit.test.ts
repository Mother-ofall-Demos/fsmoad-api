import { describe, expect, test } from 'vitest';

import { APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH } from '../../constants/application-token.constants.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { KeyPrefix } from './key-prefix.vo.ts';
import { Name } from './name.vo.ts';

describe('ApplicationToken KeyPrefix', () => {
    const prefix = '0123456789abcdef';

    test.each([
        '0'.repeat(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH),
        prefix,
        'f'.repeat(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH),
    ])('preserves an exact lowercase hexadecimal prefix (%s)', (value) => {
        // ARRANGE
        // ACT
        const actual = KeyPrefix.isValid(value);

        // ASSERT
        expect(actual).toBe(true);
        expect(KeyPrefix.from(value).value).toBe(value);
    });

    test('compares prefixes by value and distinguishes other value object types', () => {
        // ARRANGE
        // ACT
        const first = KeyPrefix.from(prefix);
        const same = KeyPrefix.from(prefix);
        const different = KeyPrefix.from('f'.repeat(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH));

        // ASSERT
        expect(first).not.toBe(same);
        expect(first.equals(same)).toBe(true);
        expect(same.equals(first)).toBe(true);
        expect(first.equals(different)).toBe(false);
        expect(first.equals(Name.from(prefix))).toBe(false);
        expect(first.equals()).toBe(false);
    });

    test.each([
        '',
        'a'.repeat(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH - 1),
        'a'.repeat(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH + 1),
        'a'.repeat(64),
        'g'.repeat(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH),
        prefix.toUpperCase(),
        '0123456789abcde_',
        '0123456789abcdeé',
        ` ${prefix}`,
        `${prefix} `,
        `${prefix}\n`,
        `${prefix}\r\n`,
        `fsmoad_${prefix}`,
        `fsmoad_${prefix}_${'ab'.repeat(32)}`,
    ])('rejects malformed prefixes with a domain error (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = KeyPrefix.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => KeyPrefix.from(value)).toThrow(DomainError);
        expect(() => KeyPrefix.from(value)).toThrow('Invalid key prefix');
    });
});
