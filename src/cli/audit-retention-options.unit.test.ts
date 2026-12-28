import { describe, expect, test } from 'vitest';

import { auditRetentionOptions } from './audit-retention-options.ts';

describe('Audit retention options', () => {
    const now = new Date('2026-03-15T10:30:00Z');

    test.each([
        { args: [], apply: false },
        { args: ['--apply'], apply: true },
    ])('uses the 30-day cutoff with arguments $args', ({ args, apply }) => {
        // ACT
        const options = auditRetentionOptions(args, now);

        // ASSERT
        expect(options).toEqual({ apply, cutoff: new Date('2026-02-13T10:30:00Z') });
    });

    test.each([['--aply'], ['--apply=false'], ['apply']])(
        'rejects invalid arguments %s',
        (argument) => {
            // ACT
            const parse = () => auditRetentionOptions([argument], now);

            // ASSERT
            expect(parse).toThrow();
        }
    );
});
