import { describe, expect, test } from 'vitest';

import { toWorkspaceDTO } from '../../../../src/application/dtos/workspace/workspace.dto.ts';
import { createApiUploadPart } from '../../../helpers/fixtures/api.helper.ts';
import { expectApiBody } from '../../../helpers/http/api.helper.ts';
import { useApiApp } from '../../../helpers/http/api-app.helper.ts';

describe('/v1/uploads/:uploadId/complete', () => {
    const getApp = useApiApp();

    test('200 - Success', async () => {
        // ARRANGE
        const app = getApp();
        const content = Buffer.from('Completed upload');
        const { workspace, session, headers } = await createApiUploadPart(app, {
            content,
            completed: true,
        });

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: `/v1/uploads/${session.id.value}/complete`,
            headers,
        });

        // ASSERT
        expect(response.statusCode, response.body).toBe(200);
        expectApiBody(response, {
            id: expect.any(String),
            name: 'example-file',
            namespace: 'documents',
            mimeType: 'application/pdf',
            extension: 'pdf',
            metadata: session.metadata.value,
            sizeBytes: String(content.length),
            status: 'READY',
            rowVersion: '1',
            createdAt: expect.any(String),
            updatedAt: expect.any(String),
            deletedAt: null,
            retentionUntil: null,
            purgedAt: null,
            workspace: toWorkspaceDTO(workspace),
            contentPaths: {
                v1: {
                    full: '/v1/files/my-workspace/documents/example-file.pdf',
                    workspace: '/v1/files/my-workspace/example-file.pdf',
                },
            },
        });
    });
});
