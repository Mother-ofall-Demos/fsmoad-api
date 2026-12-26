import { describe, expect, test } from 'vitest';

import { createApiToken } from '../../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/applications/:applicationId/tokens/:tokenId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { application, token } = await createApiToken(app);

        // ACT
        const response = await app.inject({
            method: 'DELETE',
            url: `/v1/admin/applications/${application.id.value}/tokens/${token.id.value}`,
            headers: TEST_ADMIN_HEADERS,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(204);
        expectApiBody(response, '');
    });
});
