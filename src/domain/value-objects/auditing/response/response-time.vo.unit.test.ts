import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { ResponseTime } from './response-time.vo.ts';
import { StatusCode } from './status-code.vo.ts';

describe('Response ResponseTime', () => {
    test.each([0, Number.MIN_VALUE, 0.001, 12.75, 1000, Number.MAX_SAFE_INTEGER, Number.MAX_VALUE])(
        'preserves a finite, nonnegative duration: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = ResponseTime.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const responseTime = ResponseTime.from(value);
            expect(responseTime).toBeInstanceOf(ResponseTime);
            expect(responseTime.value).toBe(value);
            expect(responseTime.equals(ResponseTime.from(value))).toBe(true);
        }
    );

    test.each([
        -Number.MIN_VALUE,
        -0.001,
        -1,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        '0',
        '12.75',
        0n,
        null,
        undefined,
        true,
        {},
        [],
    ])('rejects a negative, nonfinite, or non-number duration: %o', (value) => {
        // ARRANGE
        // ACT
        const actual = ResponseTime.isValid(value as number);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => ResponseTime.from(value as number)).toThrow(DomainError);
        expect(() => ResponseTime.from(value as number)).toThrow('Invalid response time');
    });

    test('compares durations by value and distinguishes them from status codes', () => {
        // ARRANGE
        const responseTime = ResponseTime.from(200);
        // ACT
        const actual = responseTime.equals(ResponseTime.from(200.5));

        // ASSERT
        expect(actual).toBe(false);
        expect(responseTime.equals(StatusCode.from(200))).toBe(false);
        expect(responseTime.equals()).toBe(false);
    });
});
