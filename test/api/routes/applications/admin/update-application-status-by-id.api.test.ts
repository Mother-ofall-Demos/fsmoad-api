import { describe, expect, test } from 'vitest';

import { toApplicationDTO } from '../../../../../src/application/dtos/application/application.dto.ts';
import { insertApiApplication } from '../../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/applications/:applicationId/status', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const application = await insertApiApplication(app);
        const payload = { newStatus: 'suspended' };

        // ACT
        const response = await app.inject({
            method: 'PATCH',
            url: `/v1/admin/applications/${application.id.value}/status`,
            headers: TEST_ADMIN_HEADERS,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            ...toApplicationDTO(application),
            status: payload.newStatus,
            updatedAt: expect.any(String),
        });
    });
});
