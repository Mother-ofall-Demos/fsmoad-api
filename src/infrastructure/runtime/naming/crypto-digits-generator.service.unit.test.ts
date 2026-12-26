import { describe, expect, test } from 'vitest';

import { CryptoDigitsGeneratorService } from './crypto-digits-generator.service.ts';

describe('CryptoDigitsGeneratorService', () => {
    test.each([1, 4, 8, 128])('returns exactly %i decimal digits using real entropy', (count) => {
        // ARRANGE
        // ACT
        const digits = new CryptoDigitsGeneratorService().generate(count);

        // ASSERT
        expect(digits).toHaveLength(count);
        expect(digits).toMatch(/^\d+$/);
    });

    test.each([0, -0])('returns an empty string for a count of %s', (count) => {
        // ARRANGE
        // ACT
        const actual = new CryptoDigitsGeneratorService().generate(count);

        // ASSERT
        expect(actual).toBe('');
    });

    test.each([
        -1,
        -Number.EPSILON,
        0.5,
        1.5,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        Number.MAX_SAFE_INTEGER + 1,
    ])('rejects invalid digit counts: %s', (count) => {
        // ARRANGE
        // ACT
        const act = new CryptoDigitsGeneratorService().generate.bind(
            new CryptoDigitsGeneratorService(),
            count
        );

        // ASSERT
        expect(act).toThrow(RangeError);
    });
});
