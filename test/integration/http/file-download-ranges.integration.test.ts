import { describe, expect, test } from 'vitest';

import { createIntegrationApp } from '../../helpers/database/integration-app.helper.ts';
import { createApiFile, createApiWorkspace } from '../../helpers/fixtures/api.helper.ts';

describe('File downloads over HTTP', () => {
    test('documents the range headers and responses for each download route', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);

        // ACT
        const spec = app.swagger();

        // ASSERT
        for (const path of [
            '/v1/files/{fileId}/content',
            '/v1/files/{workspaceId}/{fileId}',
            '/v1/files/{workspaceSlug}/{fileName}.{extension}',
            '/v1/files/{workspaceSlug}/{namespace}/{fileName}.{extension}',
        ]) {
            expect(spec).toMatchObject({
                paths: {
                    [path]: {
                        get: {
                            responses: {
                                200: { headers: { 'Accept-Ranges': expect.any(Object) } },
                                206: { headers: { 'Content-Range': expect.any(Object) } },
                                416: { headers: { 'Content-Range': expect.any(Object) } },
                            },
                        },
                    },
                },
            });
        }
    });

    test('serves single byte ranges and reports the full length on all four content routes', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { file, workspace, headers: auth } = await createApiFile(app, {}, Buffer.from('abc'));
        const headers = { ...auth, connection: 'close' };
        const base = await app.listen({ host: '127.0.0.1', port: 0 });
        const filename = `${file.name.value}.${file.extension.value}`;
        const paths = [
            `${file.id.value}/content`,
            `${workspace.id.value}/${file.id.value}`,
            `${workspace.slug.value}/${filename}`,
            `${workspace.slug.value}/${file.namespace.value}/${filename}`,
        ];
        const ranges = [
            { range: 'bytes=0-1', bounds: '0-1', body: 'ab' },
            { range: 'bytes=1-', bounds: '1-2', body: 'bc' },
            { range: 'bytes=-2', bounds: '1-2', body: 'bc' },
            { range: 'bytes=2-2', bounds: '2-2', body: 'c' },
            { range: 'bytes=2-999', bounds: '2-2', body: 'c' },
            { range: 'bytes=-99', bounds: '0-2', body: 'abc' },
            { range: '0-1', bounds: '0-1', body: 'ab' },
            { range: '1-', bounds: '1-2', body: 'bc' },
        ];

        for (const path of paths) {
            const url = `${base}/v1/files/${path}`;
            for (const { range, bounds, body } of ranges) {
                // ACT
                const response = await fetch(url, { headers: { ...headers, range } });

                // ASSERT
                expect(response.status, `${path} ${range}`).toBe(206);
                expect(response.headers.get('accept-ranges')).toBe('bytes');
                expect(response.headers.get('content-range')).toBe(`bytes ${bounds}/3`);
                expect(response.headers.get('content-length')).toBe(String(body.length));
                expect(await response.text()).toBe(body);
            }

            for (const range of ['bytes=3-', 'bytes=2-1', 'bytes=-0']) {
                const response = await fetch(url, { headers: { ...headers, range } });
                expect(response.status).toBe(416);
                expect(response.headers.get('content-range')).toBe('bytes */3');
                expect(await response.json()).toMatchObject({ statusCode: 416 });
            }

            const offset = await fetch(`${url}?offset=1`, { headers });
            expect(offset.status).toBe(206);
            expect(offset.headers.get('content-range')).toBe('bytes 1-2/3');
            expect(await offset.text()).toBe('bc');

            const both = await fetch(`${url}?offset=1`, {
                headers: { ...headers, range: 'bytes=0-0' },
            });
            expect(both.status).toBe(206);
            expect(both.headers.get('content-range')).toBe('bytes 0-0/3');
            expect(await both.text()).toBe('a');
        }
    });

    test('HEAD reports the full length and ignores Range', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { file, headers } = await createApiFile(app, {}, Buffer.from('abc'));
        const base = await app.listen({ host: '127.0.0.1', port: 0 });

        // ACT
        const response = await fetch(`${base}/v1/files/${file.id.value}/content`, {
            method: 'HEAD',
            headers: { ...headers, connection: 'close', range: 'bytes=0-1' },
        });

        // ASSERT
        expect(response.status).toBe(200);
        expect(response.headers.get('accept-ranges')).toBe('bytes');
        expect(response.headers.get('content-length')).toBe('3');
        expect(response.headers.get('content-range')).toBeNull();
        expect(await response.text()).toBe('');
    });

    test('enforces the 5 MiB limit and allows a client to request the remaining byte', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: { STORAGE_QUOTA: '20MB' },
        });
        const content = Buffer.alloc(5_242_881, 0x61);
        content[5_242_880] = 0x62;
        const { workspace, headers: auth } = await createApiWorkspace(app);
        const headers = { ...auth, connection: 'close' };
        const created = await app.inject({
            method: 'POST',
            url: '/v1/uploads',
            headers,
            payload: {
                workspaceId: workspace.id.value,
                name: 'large-file',
                namespace: 'documents',
                mimeType: 'text/plain',
                totalSizeBytes: String(content.length),
            },
        });
        expect(created.statusCode, created.body).toBe(200);
        const upload = `/v1/uploads/${created.json().id}`;
        const parts = [content.subarray(0, 5_242_880), content.subarray(5_242_880)];
        for (const [index, payload] of parts.entries()) {
            const part = await app.inject({
                method: 'PUT',
                url: `${upload}/parts/${index + 1}`,
                headers: { ...headers, 'content-type': 'application/octet-stream' },
                payload,
            });
            expect(part.statusCode, part.body).toBe(200);
        }
        const completed = await app.inject({ method: 'POST', url: `${upload}/complete`, headers });
        expect(completed.statusCode, completed.body).toBe(200);
        const base = await app.listen({ host: '127.0.0.1', port: 0 });
        const url = `${base}/v1/files/${completed.json().id}/content`;

        // ACT
        const full = await fetch(url, { headers });
        const oversized = await fetch(url, { headers: { ...headers, range: 'bytes=0-5242880' } });
        const suffix = await fetch(url, { headers: { ...headers, range: 'bytes=-5242881' } });
        const first = await fetch(url, { headers: { ...headers, range: 'bytes=0-' } });
        const last = await fetch(url, { headers: { ...headers, range: 'bytes=5242880-' } });

        // ASSERT
        for (const response of [full, oversized, suffix]) {
            expect(response.status).toBe(416);
            expect(response.headers.get('content-range')).toBe('bytes */5242881');
            expect(await response.json()).toMatchObject({ statusCode: 416 });
        }
        expect(first.status).toBe(206);
        expect(first.headers.get('content-range')).toBe('bytes 0-5242879/5242881');
        const downloaded = Buffer.from(await first.arrayBuffer());
        expect(downloaded.equals(content.subarray(0, 5_242_880))).toBe(true);
        expect(last.status).toBe(206);
        expect(last.headers.get('content-range')).toBe('bytes 5242880-5242880/5242881');
        expect(await last.text()).toBe('b');
    });
});
