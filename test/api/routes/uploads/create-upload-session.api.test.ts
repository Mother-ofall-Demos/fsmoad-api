import { describe, expect, test } from 'vitest';

import { createApiWorkspace } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const { workspace, headers } = await createApiWorkspace(app);
        const payload = {
            workspaceId: workspace.id.value,
            name: 'upload-session',
            namespace: 'documents',
            mimeType: 'application/pdf',
            totalSizeBytes: '3',
            metadata: { source: 'API' },
        };

        // ACT
        const response = await app.inject({ method: 'POST', url: '/v1/uploads', headers, payload });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            id: expect.any(String),
            workspace: null,
            name: payload.name,
            namespace: payload.namespace,
            mimeType: payload.mimeType,
            extension: 'pdf',
            totalSizeBytes: '3',
            metadata: payload.metadata,
            status: 'created',
            lastChunkUploaded: null,
            createdAt: expect.any(String),
            lastChunkUploadedAt: null,
            completedAt: null,
            expiresAt: expect.any(String),
            fileChunks: [
                {
                    id: expect.any(String),
                    partSign: 1,
                    initialByte: '0',
                    lastByte: '3',
                    totalCommittedOffset: '0',
                    status: 'created',
                    createdAt: expect.any(String),
                    completedAt: null,
                },
            ],
        });
    });
});
