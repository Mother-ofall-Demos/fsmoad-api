import { describe, expect, test } from 'vitest';

import { createApiFile } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody, toFileResponse } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/files/:fileId/restore', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { file, headers } = await createApiFile(app, {
            status: 'deleted',
            deletedAt: new Date(Date.now() - 1000),
            retentionUntil: new Date(Date.now() + 86_400_000),
        });

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: `/v1/files/${file.id.value}/restore`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            ...toFileResponse(file),
            status: 'READY',
            contentPaths: {
                v1: {
                    full: '/v1/files/my-workspace/documents/example-file.pdf',
                    workspace: null,
                },
            },
            deletedAt: null,
            retentionUntil: null,
            updatedAt: expect.any(String),
        });
    });
});
