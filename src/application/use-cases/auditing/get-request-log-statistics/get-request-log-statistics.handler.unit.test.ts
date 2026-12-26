import { describe, expect, test } from 'vitest';

import { createGetRequestLogStatisticsFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';

describe('GetRequestLogStatisticsHandler', () => {
    test('defaults to the current UTC day and timestamps the result after aggregation', async () => {
        // ARRANGE
        const { statistics, getStatisticsForAdmin, now, handler } =
            createGetRequestLogStatisticsFixture();
        getStatisticsForAdmin.mockImplementation(async () => {
            now.mockReturnValue(new Date('2026-12-17T15:40:01.000Z'));
            return statistics;
        });
        // ACT
        const actual = await handler.execute({});

        // ASSERT
        expect(actual).toEqual({
            period: { from: '2026-12-17T00:00:00.000Z', to: '2026-12-18T00:00:00.000Z' },
            ...statistics,
            generatedAt: '2026-12-17T15:40:01.000Z',
        });
    });

    test('preserves explicit bounds and the requested interval without mutating dates', async () => {
        // ARRANGE
        const { handler } = createGetRequestLogStatisticsFixture();
        const dateFrom = new Date('2026-12-16T04:05:06.000Z');
        const dateTo = new Date('2026-12-16T04:10:00.000Z');
        // ACT
        const result = await handler.execute({ dateFrom, dateTo, interval: 'minute' });
        // ASSERT

        expect(result.period).toEqual({ from: dateFrom.toISOString(), to: dateTo.toISOString() });
        expect(dateFrom.toISOString()).toBe('2026-12-16T04:05:06.000Z');
    });

    test.each([
        { dateFrom: new Date('2026-12-16T04:05:06.000Z') },
        { dateTo: new Date('2026-12-17T04:05:06.000Z') },
    ])('uses the adjacent 24 hours when given one bound (%j)', async (command) => {
        // ARRANGE
        const { handler } = createGetRequestLogStatisticsFixture();
        // ACT
        const result = await handler.execute(command);
        // ASSERT
        expect(result.period).toEqual({
            from: '2026-12-16T04:05:06.000Z',
            to: '2026-12-17T04:05:06.000Z',
        });
    });

    test('rejects invalid periods before querying and propagates database failures', async () => {
        // ARRANGE
        const { handler, getStatisticsForAdmin } = createGetRequestLogStatisticsFixture();
        // ACT
        const actual = handler.execute({ dateFrom: new Date(1), dateTo: new Date(0) });

        // ASSERT
        await expect(actual).rejects.toThrow('dateTo must be after dateFrom');

        const error = new Error('Database unavailable');
        getStatisticsForAdmin.mockRejectedValue(error);
        await expect(handler.execute({})).rejects.toBe(error);
    });
});
