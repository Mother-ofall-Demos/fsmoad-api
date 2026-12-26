import { describe, expect, test } from 'vitest';

import { toApplicationTokenDTO } from '../../../../../src/application/dtos/application-token/application-token.dto.ts';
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
        const payload = { name: 'Renamed token' };

        // ACT
        const response = await app.inject({
            method: 'PATCH',
            url: `/v1/admin/applications/${application.id.value}/tokens/${token.id.value}`,
            headers: TEST_ADMIN_HEADERS,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, { ...toApplicationTokenDTO(token), ...payload });
    });
});
