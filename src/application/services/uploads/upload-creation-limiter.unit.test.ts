import { describe, expect, test } from 'vitest';

import { UploadCreationLimiter } from './upload-creation-limiter.ts';

describe('UploadCreationLimiter', () => {
    test('limits each application and releases slots independently', () => {
        // ARRANGE
        const limiter = new UploadCreationLimiter();
        expect(limiter.tryAcquire('first')).toBe(true);
        expect(limiter.tryAcquire('first')).toBe(true);

        // ACT
        const rejected = limiter.tryAcquire('first');
        const other = limiter.tryAcquire('second');
        limiter.release('first');
        limiter.release('second');
        limiter.release('second');

        // ASSERT
        expect(rejected).toBe(false);
        expect(other).toBe(true);
        expect(limiter.tryAcquire('first')).toBe(true);
        expect(limiter.tryAcquire('first')).toBe(false);
    });

    test('bounds all tenants together without queueing work', () => {
        // ARRANGE
        const limiter = new UploadCreationLimiter();
        const tenants = Array.from({ length: 8 }, (_, index) => String(index));
        for (const tenant of tenants) expect(limiter.tryAcquire(tenant)).toBe(true);

        // ACT
        const rejected = limiter.tryAcquire('new');
        limiter.release('0');

        // ASSERT
        expect(rejected).toBe(false);
        expect(limiter.tryAcquire('new')).toBe(true);
    });
});
