import { describe, expect, test } from 'vitest';

import { createApiFile } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, toFileResponse } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/files/:fileId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { file, headers } = await createApiFile(app);
        const payload = { metadata: { description: 'Updated file' } };

        // ACT
        const response = await app.inject({
            method: 'PATCH',
            url: `/v1/files/${file.id.value}`,
            headers,
            payload,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            ...toFileResponse(file),
            ...payload,
            updatedAt: expect.any(String),
        });
    });
});
