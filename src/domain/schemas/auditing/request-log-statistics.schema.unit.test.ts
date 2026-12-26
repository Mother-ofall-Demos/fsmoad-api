import { describe, expect, test } from 'vitest';

import {
    MAX_REQUEST_LOG_STATISTICS_BUCKETS,
    REQUEST_LOG_STATISTICS_INTERVAL_MS,
    RequestLogStatisticsQuerySchema,
} from './request-log-statistics.schema.ts';

describe('RequestLogStatisticsQuerySchema', () => {
    const dateFrom = new Date('2026-12-17T00:00:00.000Z');

    test('defaults to hourly buckets and accepts either standalone bound', () => {
        // ARRANGE
        // ACT
        const actual = RequestLogStatisticsQuerySchema.parse({});

        // ASSERT
        expect(actual).toEqual({ interval: 'hour' });
        expect(RequestLogStatisticsQuerySchema.parse({ dateFrom })).toEqual({
            dateFrom,
            interval: 'hour',
        });
        expect(RequestLogStatisticsQuerySchema.parse({ dateTo: dateFrom })).toEqual({
            dateTo: dateFrom,
            interval: 'hour',
        });
    });

    test.each(['minute', 'hour', 'day'] as const)('accepts a bounded %s series', (interval) => {
        // ARRANGE
        const dateTo = new Date(dateFrom.getTime() + REQUEST_LOG_STATISTICS_INTERVAL_MS.day);
        // ACT
        const actual = RequestLogStatisticsQuerySchema.parse({ dateFrom, dateTo, interval });

        // ASSERT
        expect(actual).toEqual({
            dateFrom,
            dateTo,
            interval,
        });
    });

    test.each([dateFrom, new Date(dateFrom.getTime() - 1)])(
        'rejects equal and reversed bounds (%s)',
        (dateTo) => {
            // ARRANGE
            // ACT
            const act = RequestLogStatisticsQuerySchema.parse.bind(
                RequestLogStatisticsQuerySchema,
                { dateFrom, dateTo }
            );

            // ASSERT
            expect(act).toThrow('dateTo must be after dateFrom');
        }
    );

    test('limits actual calendar buckets, including partial buckets at both ends', () => {
        // ARRANGE
        const step = REQUEST_LOG_STATISTICS_INTERVAL_MS.minute;
        const dateTo = new Date(dateFrom.getTime() + MAX_REQUEST_LOG_STATISTICS_BUCKETS * step);
        // ACT
        const actual = RequestLogStatisticsQuerySchema.safeParse({
            dateFrom,
            dateTo,
            interval: 'minute',
        }).success;

        // ASSERT
        expect(actual).toBe(true);
        expect(() =>
            RequestLogStatisticsQuerySchema.parse({
                dateFrom: new Date(dateFrom.getTime() + 1),
                dateTo: new Date(dateTo.getTime() + 1),
                interval: 'minute',
            })
        ).toThrow('at most 10000');
    });

    test.each([
        { interval: 'week' },
        { dateFrom: new Date('invalid') },
        { dateTo: '2026-12-18T00:00:00Z' },
    ])('rejects invalid input %j', (input) => {
        // ARRANGE
        // ACT
        const actual = RequestLogStatisticsQuerySchema.safeParse(input).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
