import { describe, expect, test } from 'vitest';

import { APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT } from '../../constants/application-token.constants.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { KeyHash } from './key-hash.vo.ts';

describe('ApplicationToken KeyHash', () => {
    test('rehydrates a 32-byte binary digest without changing its bytes', () => {
        // ARRANGE
        const digest = Buffer.from(
            '1076d2a81f177cb60bde5449de5b802552bee694330d19285bde99f2585b99d6',
            'hex'
        );
        const hash = KeyHash.from(digest);

        // ACT
        const actual = KeyHash.isValid(digest);

        // ASSERT
        expect(actual).toBe(true);
        expect(Buffer.isBuffer(hash.value)).toBe(true);
        expect(hash.value).toEqual(digest);
        expect(hash.value).not.toBe(digest);
    });

    test('compares independent digests by their bytes', () => {
        // ARRANGE
        // ACT
        const hash = KeyHash.from(Buffer.alloc(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT, 0x11));
        const same = KeyHash.from(Buffer.alloc(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT, 0x11));
        const different = KeyHash.from(Buffer.alloc(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT, 0x22));

        // ASSERT
        expect(hash).not.toBe(same);
        expect(hash.equals(same)).toBe(true);
        expect(same.equals(hash)).toBe(true);
        expect(hash.equals(different)).toBe(false);
        expect(hash.equals()).toBe(false);
    });

    test('protects its value and equality from mutations of the supplied and returned buffers', () => {
        // ARRANGE
        const digest = Buffer.alloc(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT, 0x11);
        const hash = KeyHash.from(digest);
        const same = KeyHash.from(digest);

        digest.fill(0x22);
        const returned = hash.value;
        // ACT
        returned.fill(0x33);

        // ASSERT
        expect(hash.value).toEqual(Buffer.alloc(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT, 0x11));
        expect(hash.value).not.toBe(returned);
        expect(hash.equals(same)).toBe(true);
        expect(hash.equals(KeyHash.from(digest))).toBe(false);
    });

    test.each([
        0,
        APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT - 1,
        APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT + 1,
    ])('rejects a binary digest with %s bytes', (length) => {
        // ARRANGE
        const digest = Buffer.alloc(length);
        // ACT
        const actual = KeyHash.isValid(digest);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => KeyHash.from(digest)).toThrow(DomainError);
        expect(() => KeyHash.from(digest)).toThrow('Invalid key hash');
    });

    test.each([
        undefined,
        null,
        42,
        {},
        '00'.repeat(32),
        new Uint8Array(32),
        Array.from({ length: 32 }, () => 0),
    ])('rejects non-Buffer values (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = KeyHash.isValid(value);

        // ASSERT
        expect(actual).toBe(false);
    });
});
