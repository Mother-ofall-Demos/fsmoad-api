import { describe, expect, test } from 'vitest';

import { createApiApplication } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/storage/quota', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { headers } = await createApiApplication(app);

        // ACT
        const response = await app.inject({ method: 'GET', url: '/v1/storage/quota', headers });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, { quotaBytes: '17179869184' });
    });
});
