import Fastify from 'fastify';
import { afterEach, describe, expect, test } from 'vitest';

import { createFilePartUploadParserFixture } from '../../../test/helpers/http/parsers/file-part-upload.helper.ts';
import { MAX_BUFFER_UPLOAD_SIZE } from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import { registerFilePartUploadParser } from './file-part-upload.parser.ts';

describe('registerFilePartUploadParser', () => {
    const apps: ReturnType<typeof createFilePartUploadParserFixture>[] = [];
    afterEach(async () => {
        await Promise.all(apps.splice(0).map((app) => app.close()));
    });

    test('registers the binary content type on the actual Fastify instance', () => {
        // ARRANGE
        const app = Fastify();
        apps.push(app);

        // ACT
        registerFilePartUploadParser(app);

        // ASSERT
        expect(app.hasContentTypeParser('application/octet-stream')).toBe(true);
    });

    test('returns the exact bytes and size through the real binary parser', async () => {
        // ARRANGE
        const app = createFilePartUploadParserFixture();
        apps.push(app);
        const payload = Buffer.from([0, 255, 1]);

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/part',
            headers: { 'content-type': 'application/octet-stream' },
            payload,
        });

        // ASSERT
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ bytes: [0, 255, 1], sizeBytes: 3 });
    });

    test.each([
        [0, 400],
        [MAX_BUFFER_UPLOAD_SIZE + 1, 413],
    ])('rejects a payload of %i bytes with status %i', async (size, statusCode) => {
        // ARRANGE
        const app = createFilePartUploadParserFixture();
        apps.push(app);

        // ACT
        const response = await app.inject({
            method: 'POST',
            url: '/part',
            headers: { 'content-type': 'application/octet-stream' },
            payload: Buffer.alloc(size!),
        });

        // ASSERT
        expect(response.statusCode).toBe(statusCode);
    });
});
