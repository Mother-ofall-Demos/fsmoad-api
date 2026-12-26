import { describe, expect, test } from 'vitest';

import { createApiFile } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, expectFileContentHeaders } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/files/:fileId/content', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const content = Buffer.from('API file content');
        const { file, headers } = await createApiFile(app, {}, content);

        // ACT
        const response = await app.inject({
            method: 'GET',
            url: `/v1/files/${file.id.value}/content`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, content);
        expectFileContentHeaders(response, file, content.length);
    });
});
