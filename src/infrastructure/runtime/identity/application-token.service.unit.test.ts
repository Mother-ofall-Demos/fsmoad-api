import { describe, expect, test } from 'vitest';

import {
    APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT,
    APPLICATION_TOKEN_KEY_PREFIX_BYTES_COUNT,
} from '../../../domain/constants/application-token.constants.ts';
import { ApplicationTokenSchema } from '../../../domain/schemas/application/application-token.schema.ts';
import { ApplicationTokenService } from './application-token.service.ts';

describe('ApplicationTokenService', () => {
    const service = new ApplicationTokenService();
    const keyPrefix = '1111111111111111';
    const keySecret = '22'.repeat(32);
    const token = `fsmoad_${keyPrefix}_${keySecret}`;
    // Independent SHA-256 test vector for the complete token above.
    const keyHash = Buffer.from(
        'c4032606d48582e37dabb67f3f5dc88adfacb4e34c4a02b2aeb4acfb3fcd8951',
        'hex'
    );

    test('generates valid tokens with fresh entropy and a matching binary digest', () => {
        // ARRANGE
        const first = service.generate();
        const second = service.generate();

        // ACT
        const actual = ApplicationTokenSchema.safeParse(first.token).success;

        // ASSERT
        expect(actual).toBe(true);
        expect(ApplicationTokenSchema.safeParse(second.token).success).toBe(true);
        expect(first).toEqual({
            token: expect.stringMatching(new RegExp(`^fsmoad_${first.keyPrefix}_`)),
            keyPrefix: expect.stringMatching(
                new RegExp(`^[a-f0-9]{${APPLICATION_TOKEN_KEY_PREFIX_BYTES_COUNT * 2}}$`)
            ),
            keyHash: expect.any(Buffer),
        });
        expect(first.keyHash).toHaveLength(APPLICATION_TOKEN_KEY_HASH_BYTES_COUNT);
        expect(first.token).not.toBe(second.token);
        expect(service.validate(first.token, first.keyHash)).toBe(true);
        expect(service.validate(second.token, second.keyHash)).toBe(true);
        expect(service.validate(first.token, second.keyHash)).toBe(false);
    });

    test('accepts the known digest and rejects a changed prefix, secret, or digest', () => {
        // ARRANGE
        // ACT
        const actual = service.validate(token, keyHash);

        // ASSERT
        expect(actual).toBe(true);
        expect(service.validate(token.replace(keyPrefix, '33'.repeat(8)), keyHash)).toBe(false);
        expect(service.validate(token.replace(keySecret, '44'.repeat(32)), keyHash)).toBe(false);
        const changedHash = Buffer.from(keyHash);
        changedHash[0] = 0;
        expect(service.validate(token, changedHash)).toBe(false);
    });

    test.each([
        undefined,
        null,
        42,
        {},
        '',
        `fsmoad${keyPrefix}_${keySecret}`,
        `other_${keyPrefix}_${keySecret}`,
        `fsmoad_${keyPrefix}_${'AB'.repeat(32)}`,
        `fsmoad_${keyPrefix.slice(1)}_${keySecret}`,
        `fsmoad_${keyPrefix}_${keySecret.slice(1)}`,
        `fsmoad_${keyPrefix}_${keySecret}\n`,
        ` ${token}`,
        `${token}_extra`,
    ])('rejects malformed tokens (%j)', (invalid) => {
        // ARRANGE
        // ACT
        const actual = service.validate(invalid, keyHash);

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([
        undefined,
        null,
        '',
        '00'.repeat(32),
        {},
        new Uint8Array(32),
        Buffer.alloc(0),
        Buffer.alloc(31),
        Buffer.alloc(33),
    ])('rejects invalid stored digests without throwing (%j)', (invalid) => {
        // ARRANGE
        // ACT
        const actual = service.validate(token, invalid);

        // ASSERT
        expect(actual).toBe(false);
    });
});
