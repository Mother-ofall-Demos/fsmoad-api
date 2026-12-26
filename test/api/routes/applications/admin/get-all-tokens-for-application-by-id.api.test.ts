import { describe, expect, test } from 'vitest';

import { toApplicationTokenDTO } from '../../../../../src/application/dtos/application-token/application-token.dto.ts';
import { createApiToken } from '../../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, paginatedResponse } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/applications/:applicationId/tokens', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { application, token } = await createApiToken(app);

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: `/v1/admin/applications/${application.id.value}/tokens`,
            headers: TEST_ADMIN_HEADERS,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, paginatedResponse([toApplicationTokenDTO(token)]));
    });
});
