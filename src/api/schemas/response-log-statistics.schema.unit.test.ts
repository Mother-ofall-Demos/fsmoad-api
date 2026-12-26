import { describe, expect, test } from 'vitest';

import { ResponseLogStatisticsQueryStringSchema } from './response-log-statistics.schema.ts';

describe('ResponseLogStatisticsQueryStringSchema', () => {
    test('accepts optional bounds and converts ISO offsets to dates', () => {
        // ARRANGE
        // ACT
        const actual = ResponseLogStatisticsQueryStringSchema.parse({});

        // ASSERT
        expect(actual).toEqual({});
        expect(
            ResponseLogStatisticsQueryStringSchema.parse({
                dateFrom: '2026-12-15T02:00:00+02:00',
                dateTo: '2026-12-15T12:00:00Z',
            })
        ).toEqual({
            dateFrom: new Date('2026-12-15T00:00:00Z'),
            dateTo: new Date('2026-12-15T12:00:00Z'),
        });
    });

    test.each([
        { dateFrom: '2026-12-15' },
        { dateTo: 'invalid' },
        { dateFrom: ['2026-12-15T00:00:00Z'] },
        { dateFrom: '2026-12-15T00:00:00Z', dateTo: '2026-12-15T00:00:00Z' },
        { dateFrom: '2026-12-16T00:00:00Z', dateTo: '2026-12-15T00:00:00Z' },
    ])('rejects invalid timestamps and periods (%j)', (query) => {
        // ARRANGE
        // ACT
        const actual = ResponseLogStatisticsQueryStringSchema.safeParse(query).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
