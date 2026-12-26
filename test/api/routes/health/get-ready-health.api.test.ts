import { describe, expect, test } from 'vitest';

import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/health/ready', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();

        // ACT
        const response = await app.inject({ method: 'GET', url: '/health/ready' });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            status: 'healthy',
            components: {
                api: { status: 'healthy' },
                storage: { objects: { status: 'healthy' }, staging: { status: 'healthy' } },
                database: { status: 'healthy' },
            },
            timestamp: expect.any(String),
        });
    });
});
