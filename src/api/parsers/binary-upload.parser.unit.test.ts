import { describe, expect, test } from 'vitest';

import { MAX_BUFFER_UPLOAD_SIZE } from '../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineSimpleFileUploadEmptyFileError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
} from '../../domain/errors/storage-engine.errors.ts';
import { parseBinaryUpload } from './binary-upload.parser.ts';

describe('parseBinaryUpload', () => {
    test('returns the original binary buffer and its byte length', () => {
        // ARRANGE
        const buffer = Buffer.from([0x00, 0xff, 0x01]);

        // ACT
        const upload = parseBinaryUpload(buffer);

        // ASSERT
        expect(upload).toStrictEqual({ buffer, sizeBytes: 3 });
        expect(upload.buffer).toBe(buffer);
    });

    test('accepts a buffer exactly at the upload limit', () => {
        // ARRANGE
        const buffer = Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE);

        // ACT
        const actual = parseBinaryUpload(buffer).sizeBytes;

        // ASSERT
        expect(actual).toBe(MAX_BUFFER_UPLOAD_SIZE);
    });

    test('rejects an empty buffer', () => {
        // ARRANGE
        // ACT
        const act = parseBinaryUpload.bind(undefined, Buffer.alloc(0));

        // ASSERT
        expect(act).toThrow(StorageEngineSimpleFileUploadEmptyFileError);
    });

    test('rejects a buffer one byte over the upload limit', () => {
        // ARRANGE
        // ACT
        const act = parseBinaryUpload.bind(undefined, Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE + 1));

        // ASSERT
        expect(act).toThrow(StorageEngineSimpleFileUploadExceedsMaxSizeError);
    });
});
