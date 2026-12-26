import Fastify from 'fastify';
import { afterEach, describe, expect, test } from 'vitest';

import { createSimpleUploadParserFixture } from '../../../test/helpers/http/parsers/simple-upload.helper.ts';
import { StorageEngineSimpleFileUploadInvalidMultipartContentTypeError } from '../../domain/errors/storage-engine.errors.ts';
import { parseMultipartUploadRequest, registerSimpleUploadParser } from './simple-upload.parser.ts';

describe('registerSimpleUploadParser', () => {
    const apps: ReturnType<typeof createSimpleUploadParserFixture>[] = [];
    afterEach(async () => {
        await Promise.all(apps.splice(0).map((app) => app.close()));
    });

    test('registers both upload content types on the real framework', () => {
        // ARRANGE
        const app = Fastify();
        apps.push(app);

        // ACT
        registerSimpleUploadParser(app);

        // ASSERT
        expect(app.hasContentTypeParser('application/octet-stream')).toBe(true);
        expect(app.hasContentTypeParser('multipart/form-data')).toBe(true);
    });

    test('parses binary bytes using the actual binary parser', async () => {
        // ARRANGE
        const app = createSimpleUploadParserFixture();
        apps.push(app);

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/upload',
            headers: { 'content-type': 'application/octet-stream' },
            payload: Buffer.from([0, 255, 1]),
        });

        // ASSERT
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ buffer: '00ff01', sizeBytes: 3 });
    });

    test('parses multipart bytes using the actual multipart parser', async () => {
        // ARRANGE
        const app = createSimpleUploadParserFixture();
        apps.push(app);
        const buffer = Buffer.from('file bytes');
        const fields = {
            workspaceId: '550e8400-e29b-41d4-a716-446655440000',
            name: 'sample',
            namespace: 'documents',
        };
        const boundary = 'simple-unit-boundary';
        const payload = Buffer.concat([
            ...Object.entries(fields).map(([name, value]) =>
                Buffer.from(
                    `--${boundary}\r\nContent-Disposition: form-data; name="${name}"\r\n\r\n${value}\r\n`
                )
            ),
            Buffer.from(
                `--${boundary}\r\nContent-Disposition: form-data; name="file"; filename="sample.txt"\r\nContent-Type: text/plain\r\n\r\n`
            ),
            buffer,
            Buffer.from(`\r\n--${boundary}--\r\n`),
        ]);

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/upload',
            headers: { 'content-type': `multipart/form-data; boundary=${boundary}` },
            payload,
        });

        // ASSERT
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({
            buffer: buffer.toString('hex'),
            sizeBytes: buffer.length,
            fileName: 'sample.txt',
            mimeType: 'text/plain',
            fields,
        });
    });

    test('rejects multipart input with a missing content type', async () => {
        // ARRANGE
        const request = { headers: {} };

        // ACT
        const result = parseMultipartUploadRequest(request, Buffer.from('invalid'));

        // ASSERT
        await expect(result).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidMultipartContentTypeError
        );
    });
});
