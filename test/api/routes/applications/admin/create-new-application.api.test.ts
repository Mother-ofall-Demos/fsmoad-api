import { describe, expect, test } from 'vitest';

import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/applications', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const payload = { name: 'Example', status: 'active', quotaBytes: '1024' };

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/v1/admin/applications',
            headers: TEST_ADMIN_HEADERS,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            id: expect.any(String),
            ...payload,
            usedBytes: '0',
            reservedBytes: '0',
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
        });
    });
});
