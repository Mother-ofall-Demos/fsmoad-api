import { describe, expect, test } from 'vitest';

import { UtcDateService } from './utc-date.service.ts';

describe('UtcDateService', () => {
    test('returns an independent Date within the current UTC time window', () => {
        // ARRANGE
        const service = new UtcDateService();
        const before = Date.now();

        const first = service.now();
        const second = service.now();

        const after = Date.now();
        // ACT
        const actual = first.getTime();

        // ASSERT
        expect(actual).toBeGreaterThanOrEqual(before);
        expect(second.getTime()).toBeLessThanOrEqual(after);
        expect(first).not.toBe(second);
        expect(first.toISOString()).toMatch(/Z$/);
    });
});
