import { describe, expect, test } from 'vitest';

import { createApiApplication } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/workspaces', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { headers } = await createApiApplication(app);
        const payload = {
            title: 'Documents',
            description: 'Files',
            name: 'documents',
            slug: 'documents',
        };

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/v1/workspaces',
            headers,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            id: expect.any(String),
            ...payload,
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
        });
    });
});
