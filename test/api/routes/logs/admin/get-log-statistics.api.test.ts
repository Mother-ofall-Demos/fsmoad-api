import { describe, expect, test } from 'vitest';

import { createRequestLogStatistics } from '../../../../helpers/factories/request-log.helper.ts';
import { createResponseLogStatistics } from '../../../../helpers/factories/response-log.helper.ts';
import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/logs/statistics', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const period = { from: '2026-12-10T00:00:00.000Z', to: '2026-12-10T00:01:00.000Z' };

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: '/v1/admin/logs/statistics',
            headers: TEST_ADMIN_HEADERS,
            query: { dateFrom: period.from, dateTo: period.to, interval: 'minute' },
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            requests: {
                period,
                ...createRequestLogStatistics({
                    timeSeries: {
                        interval: 'minute',
                        data: [{ timestamp: period.from, totalRequests: 0 }],
                    },
                }),
                generatedAt: expect.any(String),
            },
            responses: {
                period,
                ...createResponseLogStatistics(),
                generatedAt: expect.any(String),
            },
        });
    });
});
