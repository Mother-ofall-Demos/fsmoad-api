import { describe, expect, test } from 'vitest';

import { failure, success } from './result.shared.ts';

describe('Result', () => {
    test('preserves successful values and expected failure reasons', () => {
        // ARRANGE
        const value = { count: 0 };
        // ACT
        const actual = success(value);

        // ASSERT
        expect(actual).toEqual({ ok: true, value });
        expect(failure('conflict')).toEqual({ ok: false, reason: 'conflict' });
    });
});
