import { describe, expect, test } from 'vitest';

import { createApiPublishedUpload } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, expectFileContentHeaders } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads/:uploadId/parts/:partIdentifier', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const content = Buffer.from('Published content');
        const { session, part, headers } = await createApiPublishedUpload(app, content);

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: `/v1/uploads/${session.id.value}/parts/${part.id.value}`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, content);
        expectFileContentHeaders(response, session, content.length, {
            mimeType: 'application/octet-stream',
            extension: '',
        });
    });
});
