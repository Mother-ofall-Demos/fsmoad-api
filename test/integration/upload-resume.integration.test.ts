import { describe, expect, test } from 'vitest';

import { createIntegrationApp } from '../helpers/database/integration-app.helper.ts';
import { createApiWorkspace } from '../helpers/fixtures/api.helper.ts';

describe('Resuming an upload through HEAD and PATCH', () => {
    test('resumes at zero when only the short final part was uploaded and advances across it', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: { STORAGE_QUOTA: '20MB', CORS_ORIGINS: 'https://client.example' },
        });
        const { workspace, headers } = await createApiWorkspace(app);
        const created = await app.inject({
            method: 'POST',
            url: '/v1/uploads',
            headers,
            payload: {
                workspaceId: workspace.id.value,
                name: 'resume',
                namespace: 'documents',
                mimeType: 'text/plain',
                totalSizeBytes: '5242883',
            },
        });
        expect(created.statusCode, created.body).toBe(200);
        const url = `/v1/uploads/${created.json().id}`;
        const binary = { ...headers, 'content-type': 'application/octet-stream' };
        const putLast = () =>
            app.inject({
                method: 'PUT',
                url: `${url}/parts/2`,
                headers: binary,
                payload: Buffer.from('abc'),
            });
        const head = () =>
            app.inject({
                method: 'HEAD',
                url,
                headers: { ...headers, origin: 'https://client.example' },
            });

        // ACT
        const initial = await head();
        const finalPart = await putLast();
        const retry = await putLast();
        const gap = await head();
        const patch = await app.inject({
            method: 'PATCH',
            url,
            headers: { ...binary, 'upload-offset': gap.headers['upload-offset'] },
            payload: Buffer.alloc(5_242_880),
        });
        const complete = await head();

        // ASSERT
        expect(initial.headers).toMatchObject({
            'upload-offset': '0',
            'upload-committed-bytes': '0',
            'upload-length': '5242883',
        });
        expect(finalPart.statusCode).toBe(200);
        expect(retry.statusCode).toBe(200);
        expect(retry.json()).toEqual(finalPart.json());
        expect(gap.statusCode).toBe(200);
        expect(gap.headers).toMatchObject({
            'upload-offset': '0',
            'upload-committed-bytes': '3',
            'upload-length': '5242883',
        });
        expect(gap.headers['access-control-expose-headers']).toContain('Upload-Committed-Bytes');
        expect(patch.statusCode, patch.body).toBe(200);
        expect(patch.json()).toMatchObject({ partSign: 1, status: 'completed' });
        expect(complete.headers).toMatchObject({
            'upload-offset': '5242883',
            'upload-committed-bytes': '5242883',
            'upload-length': '5242883',
        });
    });
});
