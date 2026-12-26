import { describe, expect, test } from 'vitest';

import { toApplicationDTO } from '../../../../../src/application/dtos/application/application.dto.ts';
import { insertApiApplication } from '../../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../../helpers/http/api-app.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';

describe('/v1/admin/applications/:applicationId/tokens', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const application = await insertApiApplication(app);
        const payload = { name: 'Example token' };

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: `/v1/admin/applications/${application.id.value}/tokens`,
            headers: TEST_ADMIN_HEADERS,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            token: expect.stringMatching(/^fsmoad_[0-9a-f]{16}_[0-9a-f]{64}$/),
            details: {
                id: expect.any(String),
                application: toApplicationDTO(application),
                name: payload.name,
                keyPrefix: expect.stringMatching(/^[0-9a-f]{16}$/),
                expiresAt: null,
                revokedAt: null,
                lastUsedAt: null,
                createdAt: expect.any(String),
            },
        });
    });
});
