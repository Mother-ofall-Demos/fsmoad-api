import { describe, expect, test } from 'vitest';

import {
    boundary,
    createMultipartBody,
    createMultipartFieldPart,
    createMultipartFilePart,
} from '../../../test/helpers/http/parsers/multipart-upload.helper.ts';
import { MAX_BUFFER_UPLOAD_SIZE } from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineSimpleFileUploadEmptyFileError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
    StorageEngineSimpleFileUploadFieldsLimitExceededError,
    StorageEngineSimpleFileUploadInvalidFileFieldError,
    StorageEngineSimpleFileUploadInvalidFileStreamError,
    StorageEngineSimpleFileUploadInvalidMultipartContentTypeError,
    StorageEngineSimpleFileUploadInvalidMultipartError,
    StorageEngineSimpleFileUploadMissingUploadError,
    StorageEngineSimpleFileUploadPartsLimitExceededError,
} from '../../domain/errors/storage-engine.errors.ts';
import { parseMultipartUpload } from './multipart-upload.parser.ts';

const contentType = `multipart/form-data; boundary=${boundary}`;
const fields = {
    workspaceId: '550e8400-e29b-41d4-a716-446655440000',
    name: 'sample',
    namespace: 'documents',
};

const metadataParts = Object.entries(fields).map(([name, value]) =>
    createMultipartFieldPart(name, value)
);

describe('parseMultipartUpload', () => {
    test('returns file bytes, byte count, basename, MIME type, and metadata fields', async () => {
        // ARRANGE
        const buffer = Buffer.from([0x00, 0xff, 0x80, 0x01]);

        // ACT
        const actual = parseMultipartUpload(
            createMultipartBody(createMultipartFilePart(buffer), ...metadataParts),
            contentType
        );

        // ASSERT
        await expect(actual).resolves.toStrictEqual({
            buffer,
            sizeBytes: buffer.length,
            fileName: 'sample.bin',
            mimeType: 'application/octet-stream',
            fields,
        });
    });

    test('accepts a file exactly at the upload limit', async () => {
        // ARRANGE
        const body = createMultipartBody(
            ...metadataParts,
            createMultipartFilePart(Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE))
        );

        // ACT
        const actual = parseMultipartUpload(body, contentType);

        // ASSERT
        await expect(actual).resolves.toHaveProperty('sizeBytes', MAX_BUFFER_UPLOAD_SIZE);
    });

    test('rejects a file one byte over the upload limit', async () => {
        // ARRANGE
        const body = createMultipartBody(
            createMultipartFilePart(Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE + 1))
        );

        // ACT
        const actual = parseMultipartUpload(body, contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadExceedsMaxSizeError
        );
    });

    test('rejects an empty file', async () => {
        // ARRANGE
        const body = createMultipartBody(createMultipartFilePart(Buffer.alloc(0)));

        // ACT
        const actual = parseMultipartUpload(body, contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(StorageEngineSimpleFileUploadEmptyFileError);
    });

    test.each(['application/json', 'multipart/form-data'])(
        'rejects an invalid multipart content type (%s)',
        async (invalidContentType) => {
            // ARRANGE
            // ACT
            const actual = parseMultipartUpload(Buffer.alloc(0), invalidContentType);

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(
                StorageEngineSimpleFileUploadInvalidMultipartContentTypeError
            );
        }
    );

    test('rejects a file submitted under a different field name', async () => {
        // ARRANGE
        const body = createMultipartBody(
            createMultipartFilePart(Buffer.from('data'), 'attachment')
        );

        // ACT
        const actual = parseMultipartUpload(body, contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidFileFieldError
        );
    });

    test('rejects an unexpected form field', async () => {
        // ARRANGE
        // ACT
        const actual = parseMultipartUpload(
            createMultipartBody(createMultipartFieldPart('note', 'hello')),
            contentType
        );

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadFieldsLimitExceededError
        );
    });

    test('rejects a repeated metadata field', async () => {
        // ARRANGE
        const field = createMultipartFieldPart('workspaceId', fields.workspaceId);
        const body = createMultipartBody(
            field,
            createMultipartFilePart(Buffer.from('data')),
            field
        );

        // ACT
        const actual = parseMultipartUpload(body, contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadFieldsLimitExceededError
        );
    });

    test('rejects an upload with missing metadata fields', async () => {
        // ARRANGE
        const body = createMultipartBody(createMultipartFilePart(Buffer.from('data')));

        // ACT
        const actual = parseMultipartUpload(body, contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidMultipartError
        );
    });

    test('rejects a request with more than four parts', async () => {
        // ARRANGE
        const part = createMultipartFilePart(Buffer.from('data'));

        // ACT
        const actual = parseMultipartUpload(
            createMultipartBody(...metadataParts, part, part),
            contentType
        );

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadPartsLimitExceededError
        );
    });

    test('rejects a well-formed body that contains no file', async () => {
        // ARRANGE
        // ACT
        const actual = parseMultipartUpload(createMultipartBody(), contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadMissingUploadError
        );
    });

    test('rejects malformed multipart framing', async () => {
        // ARRANGE
        // ACT
        const actual = parseMultipartUpload(Buffer.from('invalid multipart body'), contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidMultipartError
        );
    });

    test('rejects an interrupted file stream', async () => {
        // ARRANGE
        const unclosedBody = createMultipartFilePart(Buffer.from('partial file'));

        // ACT
        const actual = parseMultipartUpload(unclosedBody, contentType);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(
            StorageEngineSimpleFileUploadInvalidFileStreamError
        );
    });
});
