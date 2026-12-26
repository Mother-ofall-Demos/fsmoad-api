import { describe, expect, test } from 'vitest';

import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();

        // ACT
        const response = await app.inject({ method: 'GET', url: '/v1' });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, { message: 'FSMOAD Api (Files API) is up and running!' });
    });
});
