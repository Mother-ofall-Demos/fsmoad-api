import { describe, expect, test } from 'vitest';

import { SIMPLE_UPLOAD_HEADERS } from '../../../../src/domain/constants/storage-engine/simple-file-upload.constants.ts';
import { createApiWorkspace } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/files', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { workspace, headers } = await createApiWorkspace(app);
        const content = Buffer.from('Direct upload');

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/v1/files',
            headers: {
                ...headers,
                'content-type': 'application/octet-stream',
                [SIMPLE_UPLOAD_HEADERS.WORKSPACE_ID]: workspace.id.value,
                [SIMPLE_UPLOAD_HEADERS.NAME]: 'uploaded-file',
                [SIMPLE_UPLOAD_HEADERS.NAMESPACE]: 'documents',
                [SIMPLE_UPLOAD_HEADERS.MIME_TYPE]: 'text/plain',
            },
            payload: content,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            id: expect.any(String),
            name: 'uploaded-file',
            namespace: 'documents',
            mimeType: 'text/plain',
            extension: 'txt',
            metadata: {},
            sizeBytes: String(content.length),
            status: 'READY',
            rowVersion: '1',
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
            deletedAt: null,
            retentionUntil: null,
            purgedAt: null,
            workspace: null,
            contentPaths: {
                v1: {
                    full: '/v1/files/my-workspace/documents/uploaded-file.txt',
                    workspace: '/v1/files/my-workspace/uploaded-file.txt',
                },
            },
        });
    });
});
