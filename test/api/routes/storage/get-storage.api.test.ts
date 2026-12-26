import { describe, expect, test } from 'vitest';

import { createApiApplication } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, setApplicationAccounting } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/storage', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { application, headers } = await createApiApplication(app);
        await setApplicationAccounting(app, application.id, { usedBytes: 12n, reservedBytes: 3n });

        // ACT
        const response = await app.inject({ method: 'GET', url: '/v1/storage', headers });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            totalQuotaBytes: '17179869184',
            usedBytes: '12',
            reservedBytes: '3',
            sumedUsedBytes: '15',
        });
    });
});
