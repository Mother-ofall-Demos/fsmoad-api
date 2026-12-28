import { describe, expect, test } from 'vitest';

import { createApiUploadPart } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads/:uploadId', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { session, headers } = await createApiUploadPart(app, { completed: true });

        // ACT
        const response = await app.inject({
            method: 'HEAD',
            url: `/v1/uploads/${session.id.value}`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, '');
        expect(response.headers).toMatchObject({
            'upload-offset': '3',
            'upload-committed-bytes': '3',
            'upload-length': '3',
            'cache-control': 'no-store',
        });
    });
});
