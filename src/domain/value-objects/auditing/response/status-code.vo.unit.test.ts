import { describe, expect, test } from 'vitest';

import { DomainError } from '../../../errors/domain.error.ts';
import { ResponseTime } from './response-time.vo.ts';
import { StatusCode } from './status-code.vo.ts';

describe('Response StatusCode', () => {
    test.each([100, 101, 199, 200, 200.5, 204, 301, 399, 400, 404, 499, 500, 503, 599])(
        'preserves a numeric status code within the configured range: %s',
        (value) => {
            // ARRANGE
            // ACT
            const actual = StatusCode.isValid(value);

            // ASSERT
            expect(actual).toBe(true);
            const statusCode = StatusCode.from(value);
            expect(statusCode).toBeInstanceOf(StatusCode);
            expect(statusCode.value).toBe(value);
            expect(statusCode.equals(StatusCode.from(value))).toBe(true);
        }
    );

    test.each([
        -1,
        0,
        99,
        99.999,
        599.001,
        600,
        Number.NaN,
        Number.NEGATIVE_INFINITY,
        Number.POSITIVE_INFINITY,
        '200',
        200n,
        null,
        undefined,
        true,
        {},
        [],
    ])('rejects an out-of-range, nonfinite, or non-number status code: %o', (value) => {
        // ARRANGE
        // ACT
        const actual = StatusCode.isValid(value as number);

        // ASSERT
        expect(actual).toBe(false);
        expect(() => StatusCode.from(value as number)).toThrow(DomainError);
        expect(() => StatusCode.from(value as number)).toThrow('Invalid status code');
    });

    test('compares status codes by value and distinguishes them from response times', () => {
        // ARRANGE
        const statusCode = StatusCode.from(200);
        // ACT
        const actual = statusCode.equals(StatusCode.from(201));

        // ASSERT
        expect(actual).toBe(false);
        expect(statusCode.equals(ResponseTime.from(200))).toBe(false);
        expect(statusCode.equals()).toBe(false);
    });
});
