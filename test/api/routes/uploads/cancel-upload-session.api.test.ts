import { describe, expect, test } from 'vitest';

import { createApiUpload } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, setApplicationAccounting } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads/:uploadId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { application, session, headers } = await createApiUpload(app);
        await setApplicationAccounting(app, application.id, {
            usedBytes: 0n,
            reservedBytes: session.totalSizeBytes.value,
        });

        // ACT
        const response = await app.inject({
            method: 'DELETE',
            url: `/v1/uploads/${session.id.value}`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(204);
        expectApiBody(response, '');
    });
});
