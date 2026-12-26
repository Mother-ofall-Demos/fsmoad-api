import { describe, expect, test } from 'vitest';

import { ResponseLogStatisticsQuerySchema } from './response-log-statistics.schema.ts';

describe('ResponseLogStatisticsQuerySchema', () => {
    const dateFrom = new Date('2026-12-15T00:00:00.000Z');

    test.each([
        {},
        { dateFrom },
        { dateTo: dateFrom },
        {
            dateFrom,
            dateTo: new Date('2026-12-15T12:00:00.000Z'),
        },
    ])('accepts optional and ordered date bounds (%j)', (query) => {
        // ARRANGE
        // ACT
        const actual = ResponseLogStatisticsQuerySchema.parse(query);

        // ASSERT
        expect(actual).toEqual(query);
    });

    test.each([dateFrom, new Date(dateFrom.getTime() - 1)])(
        'rejects equal and reversed bounds (%s)',
        (dateTo) => {
            // ARRANGE
            // ACT
            const act = ResponseLogStatisticsQuerySchema.parse.bind(
                ResponseLogStatisticsQuerySchema,
                { dateFrom, dateTo }
            );

            // ASSERT
            expect(act).toThrow('dateTo must be after dateFrom');
        }
    );

    test.each([{ dateFrom: new Date('invalid') }, { dateTo: '2026-12-15' }])(
        'rejects invalid date input (%j)',
        (query) => {
            // ARRANGE
            // ACT
            const actual = ResponseLogStatisticsQuerySchema.safeParse(query).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );
});
