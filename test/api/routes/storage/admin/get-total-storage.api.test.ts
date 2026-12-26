import { describe, expect, test } from 'vitest';

import { insertApiApplication } from '../../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, setApplicationAccounting } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/storage', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const application = await insertApiApplication(app);
        await setApplicationAccounting(app, application.id, { usedBytes: 12n, reservedBytes: 3n });

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: '/v1/admin/storage',
            headers: TEST_ADMIN_HEADERS,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            physicalDiskSpace: {
                maximum: expect.stringMatching(/^\d+$/),
                available: expect.stringMatching(/^\d+$/),
                used: '0',
            },
            measuredAnalytics: {
                totalQuotaBytes: '17179869184',
                usedBytes: '12',
                reservedBytes: '3',
                sumedUsedBytes: '15',
            },
        });
    });
});
