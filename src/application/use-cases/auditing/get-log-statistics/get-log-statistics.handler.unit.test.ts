import { setImmediate } from 'node:timers/promises';

import { describe, expect, test } from 'vitest';

import { createDeferred } from '../../../../../test/helpers/concurrency/deferred.helper.ts';
import { createRequestLogStatistics } from '../../../../../test/helpers/factories/request-log.helper.ts';
import { createResponseLogStatistics } from '../../../../../test/helpers/factories/response-log.helper.ts';
import { createGetLogStatisticsFixture } from '../../../../../test/helpers/fixtures/auditing/handlers.helper.ts';
import type { RequestLogsRepositoryPort } from '../../../../domain/ports/request-logs-repository.port.ts';
import type { ResponseLogsRepositoryPort } from '../../../../domain/ports/response-logs-repository.port.ts';
import { LogStatisticsDTOSchema } from '../../../../domain/schemas/auditing/log-statistics.schema.ts';

describe('GetLogStatisticsHandler', () => {
    test('composes the complete DTOs and forwards the same command to both handlers', async () => {
        // ARRANGE
        const { handler, getRequests, getResponses, requests, responses } =
            createGetLogStatisticsFixture();
        const command = {
            dateFrom: new Date(requests.period.from),
            dateTo: new Date(requests.period.to),
            interval: 'hour' as const,
        };
        // ACT
        const result = await handler.execute(command);
        // ASSERT
        expect(result).toEqual({ requests, responses });
        expect(LogStatisticsDTOSchema.parse(result)).toEqual(result);
        expect(getRequests).toHaveBeenCalledExactlyOnceWith(command);
        expect(getResponses).toHaveBeenCalledExactlyOnceWith({
            dateFrom: command.dateFrom,
            dateTo: command.dateTo,
        });
    });

    test.each([
        { command: {}, from: '2026-12-18T00:00:00.000Z', to: '2026-12-19T00:00:00.000Z' },
        {
            command: { dateFrom: new Date('2026-12-17T00:00:00Z') },
            from: '2026-12-17T00:00:00.000Z',
            to: '2026-12-18T00:00:00.000Z',
        },
        {
            command: { dateTo: new Date('2026-12-18T00:00:00Z') },
            from: '2026-12-17T00:00:00.000Z',
            to: '2026-12-18T00:00:00.000Z',
        },
    ])(
        'resolves optional date bounds consistently in both reports ($command)',
        async ({ command, from, to }) => {
            // ARRANGE
            const { handler } = createGetLogStatisticsFixture();

            // ACT
            const result = await handler.execute(command);

            // ASSERT
            expect(result).toMatchObject({
                requests: {
                    period: { from, to },
                },
                responses: {
                    period: { from, to },
                },
            });
        }
    );

    test.each(['requests', 'responses'] as const)(
        'starts both handlers concurrently and waits for both when %s finishes first',
        async (firstToFinish) => {
            // ARRANGE
            const { handler, getRequests, getResponses, requests, responses } =
                createGetLogStatisticsFixture();
            const pendingRequests =
                createDeferred<
                    Awaited<ReturnType<RequestLogsRepositoryPort['getStatisticsForAdmin']>>
                >();
            const pendingResponses =
                createDeferred<
                    Awaited<ReturnType<ResponseLogsRepositoryPort['getStatisticsForAdmin']>>
                >();
            getRequests.mockReturnValue(pendingRequests.promise);
            getResponses.mockReturnValue(pendingResponses.promise);
            const command = {
                dateFrom: new Date(requests.period.from),
                dateTo: new Date(requests.period.to),
            };
            let completed = false;
            // ACT
            const result = handler.execute(command).then((statistics) => {
                completed = true;
                return statistics;
            });

            // ASSERT
            expect(getRequests).toHaveBeenCalledExactlyOnceWith({ ...command, interval: 'hour' });
            expect(getResponses).toHaveBeenCalledExactlyOnceWith(command);
            const finish = {
                requests: () => pendingRequests.resolve(createRequestLogStatistics()),
                responses: () =>
                    pendingResponses.resolve(
                        createResponseLogStatistics({ storage: responses.storage })
                    ),
            };
            finish[firstToFinish]();
            await setImmediate();
            expect(completed).toBe(false);

            finish[firstToFinish === 'requests' ? 'responses' : 'requests']();
            await expect(result).resolves.toEqual({ requests, responses });
        }
    );

    test.each(['requests', 'responses'] as const)(
        'propagates a %s failure while the other handler is still pending',
        async (failingHandler) => {
            // ARRANGE
            const { handler, getRequests, getResponses, responses } =
                createGetLogStatisticsFixture();
            const pendingRequests =
                createDeferred<
                    Awaited<ReturnType<RequestLogsRepositoryPort['getStatisticsForAdmin']>>
                >();
            const pendingResponses =
                createDeferred<
                    Awaited<ReturnType<ResponseLogsRepositoryPort['getStatisticsForAdmin']>>
                >();
            getRequests.mockReturnValue(pendingRequests.promise);
            getResponses.mockReturnValue(pendingResponses.promise);
            const error = new Error(`${failingHandler} statistics failed`);
            // ACT
            const command = {};
            // ASSERT
            const rejection = expect(handler.execute(command)).rejects.toBe(error);

            const pending = { requests: pendingRequests, responses: pendingResponses };
            pending[failingHandler].reject(error);
            await rejection;
            pendingRequests.resolve(createRequestLogStatistics());
            pendingResponses.resolve(createResponseLogStatistics({ storage: responses.storage }));
        }
    );
});
