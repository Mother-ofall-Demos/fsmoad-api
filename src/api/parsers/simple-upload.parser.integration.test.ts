import { describe, expect, test } from 'vitest';

import {
    createSimpleUploadMultipartBody,
    injectSimpleUploadMultipart,
} from '../../../test/helpers/http/parsers/simple-upload-integration.helper.ts';
import {
    MAX_BUFFER_UPLOAD_SIZE,
    MAX_MULTIPART_BODY_SIZE,
} from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import { StorageEngineSimpleFileUploadExceedsMaxSizeError } from '../../domain/errors/storage-engine.errors.ts';

describe('registerSimpleUploadParser with Fastify', () => {
    test('accepts a 5 MiB multipart file when its framing exceeds the server body limit', async () => {
        // ARRANGE
        const payload = createSimpleUploadMultipartBody(MAX_BUFFER_UPLOAD_SIZE);

        // ACT
        const response = await injectSimpleUploadMultipart(payload, MAX_BUFFER_UPLOAD_SIZE);

        // ASSERT
        expect(response.statusCode).toBe(200);
        expect(response.json()).toEqual({ sizeBytes: MAX_BUFFER_UPLOAD_SIZE });
    });

    test('rejects a multipart file one byte over the file limit', async () => {
        // ARRANGE
        const payload = createSimpleUploadMultipartBody(MAX_BUFFER_UPLOAD_SIZE + 1);

        // ACT
        const response = await injectSimpleUploadMultipart(payload, MAX_MULTIPART_BODY_SIZE);

        // ASSERT
        expect(response.statusCode).toBe(413);
        expect(response.json()).toMatchObject({
            message: new StorageEngineSimpleFileUploadExceedsMaxSizeError().message,
        });
    });

    test('rejects a multipart request one byte over the multipart body limit', async () => {
        // ARRANGE
        const body = createSimpleUploadMultipartBody(1);
        const epilogue = Buffer.alloc(MAX_MULTIPART_BODY_SIZE + 1 - body.length);

        // ACT
        const response = await injectSimpleUploadMultipart(
            Buffer.concat([body, epilogue]),
            10 * 1024 * 1024
        );

        // ASSERT
        expect(response.statusCode).toBe(413);
        expect(response.json()).toMatchObject({ code: 'FST_ERR_CTP_BODY_TOO_LARGE' });
    });
});
