import { describe, expect, test } from 'vitest';

import { RequestLogStatisticsQueryStringSchema } from './request-log-statistics.schema.ts';

describe('RequestLogStatisticsQueryStringSchema', () => {
    test('parses ISO offsets to dates and defaults to hourly buckets', () => {
        // ARRANGE
        // ACT
        const actual = RequestLogStatisticsQueryStringSchema.parse({});

        // ASSERT
        expect(actual).toEqual({ interval: 'hour' });
        expect(
            RequestLogStatisticsQueryStringSchema.parse({
                dateFrom: '2026-12-17T02:00:00+02:00',
                dateTo: '2026-12-18T00:00:00Z',
                interval: 'day',
            })
        ).toEqual({
            dateFrom: new Date('2026-12-17T00:00:00Z'),
            dateTo: new Date('2026-12-18T00:00:00Z'),
            interval: 'day',
        });
    });

    test.each([
        { dateFrom: '2026-12-17' },
        { dateTo: 'invalid' },
        { interval: 'week' },
        { dateFrom: ['2026-12-17T00:00:00Z'] },
        { dateFrom: '2026-12-17T00:00:00Z', dateTo: '2026-12-17T00:00:00Z' },
        { dateFrom: '2026-12-18T00:00:00Z', dateTo: '2026-12-17T00:00:00Z' },
        { dateFrom: '2026-12-01T00:00:00Z', dateTo: '2026-12-17T00:00:00Z', interval: 'minute' },
    ])('rejects invalid bounds and intervals (%j)', (query) => {
        // ARRANGE
        // ACT
        const actual = RequestLogStatisticsQueryStringSchema.safeParse(query).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
