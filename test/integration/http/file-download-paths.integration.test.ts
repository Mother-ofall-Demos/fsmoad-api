import { describe, expect, test } from 'vitest';

import { SIMPLE_UPLOAD_HEADERS } from '../../../src/domain/constants/storage-engine/simple-file-upload.constants.ts';
import { createIntegrationApp } from '../../helpers/database/integration-app.helper.ts';
import { createApiFile, createApiWorkspace } from '../../helpers/fixtures/api.helper.ts';

describe('File download paths', () => {
    test('resolves a full path at the name, slug, extension and encoded namespace limits', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const name = 'a'.repeat(300);
        const slug = 'b'.repeat(300);
        const extension = 'x'.repeat(20);
        const namespace = '😀'.repeat(25);
        const content = Buffer.from('file at the limits');
        const { file, workspace, headers } = await createApiFile(app, { extension }, content);
        const slugUpdate = await app.inject({
            method: 'PATCH',
            url: `/v1/workspaces/${workspace.id.value}/slug`,
            headers,
            payload: { slug },
        });
        expect(slugUpdate.statusCode, slugUpdate.body).toBe(200);

        // ACT
        const updated = await app.inject({
            method: 'PATCH',
            url: `/v1/files/${file.id.value}`,
            headers,
            payload: { name, namespace },
        });

        // ASSERT
        expect(updated.statusCode, updated.body).toBe(200);
        const paths = updated.json().contentPaths.v1;
        expect(paths).toEqual({
            full: `/v1/files/${slug}/${encodeURIComponent(namespace)}/${name}.${extension}`,
            workspace: null,
        });
        const download = await app.inject({ url: paths.full, headers });
        expect(download.statusCode, download.body).toBe(200);
        expect(download.rawPayload).toEqual(content);
    });

    test('advertises only the unambiguous path for duplicate filenames and keeps collision retries usable', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { workspace, headers } = await createApiWorkspace(app);
        const name = 'a'.repeat(300);
        const upload = (namespace: string, payload: string) =>
            app.inject({
                method: 'POST',
                url: '/v1/files?autoConfigName=true',
                headers: {
                    ...headers,
                    'content-type': 'application/octet-stream',
                    [SIMPLE_UPLOAD_HEADERS.WORKSPACE_ID]: workspace.id.value,
                    [SIMPLE_UPLOAD_HEADERS.NAME]: name,
                    [SIMPLE_UPLOAD_HEADERS.NAMESPACE]: namespace,
                    [SIMPLE_UPLOAD_HEADERS.MIME_TYPE]: 'text/plain',
                },
                payload,
            });

        // ACT
        const first = await upload('reports/Q1 ?#%', 'first');
        const second = await upload('archive', 'second');
        const collision = await upload('archive', 'third');

        // ASSERT
        for (const [response, body] of [
            [first, 'first'],
            [second, 'second'],
            [collision, 'third'],
        ] as const) {
            expect(response.statusCode, response.body).toBe(200);
            const paths = response.json().contentPaths.v1;
            expect(paths.workspace).toBeNull();
            const download = await app.inject({ url: paths.full, headers });
            expect(download.statusCode, download.body).toBe(200);
            expect(download.body).toBe(body);
        }
        expect(collision.json().name).toMatch(/^a{295}-\d{4}$/);
        const ambiguous = await app.inject({
            url: `/v1/files/${workspace.slug.value}/${name}.txt`,
            headers,
        });
        expect(ambiguous.statusCode).toBe(409);
    });

    test('rejects unusable write parameters before changing the stored file', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { file, workspace, headers } = await createApiFile(app, {}, Buffer.from('abc'));
        const fileUrl = `/v1/files/${file.id.value}`;
        const name = 'x'.repeat(301);
        const namespace = `${'😀'.repeat(25)}x`;

        // ACT
        const requests = [
            { url: fileUrl, payload: { name } },
            { url: fileUrl, payload: { namespace } },
            { url: fileUrl, payload: { namespace: '.' } },
            { url: fileUrl, payload: { namespace: '..' } },
            { url: fileUrl, payload: { namespace: '\uD800' } },
            { url: `/v1/workspaces/${workspace.id.value}/slug`, payload: { slug: name } },
        ];
        for (const request of requests) {
            const response = await app.inject({ method: 'PATCH', headers, ...request });
            expect(response.statusCode, response.body).toBe(400);
        }

        // ASSERT
        const metadata = await app.inject({ url: fileUrl, headers });
        expect(metadata.json()).toMatchObject({
            name: file.name.value,
            namespace: file.namespace.value,
            workspace: { slug: workspace.slug.value },
        });
    });

    test('keeps older files with oversized names accessible by ID', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const name = 'x'.repeat(301);
        const content = Buffer.from('legacy bytes');
        const { file, headers } = await createApiFile(app, { name }, content);
        const url = `/v1/files/${file.id.value}`;

        // ACT
        const metadata = await app.inject({ url, headers });
        const download = await app.inject({ url: `${url}/content`, headers });

        // ASSERT
        expect(metadata.statusCode, metadata.body).toBe(200);
        expect(metadata.json()).toMatchObject({
            name,
            contentPaths: { v1: { full: null, workspace: null } },
        });
        expect(download.statusCode, download.body).toBe(200);
        expect(download.rawPayload).toEqual(content);
    });
});
