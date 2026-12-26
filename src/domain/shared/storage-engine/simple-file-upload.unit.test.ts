import { describe, expect, test } from 'vitest';

import { MAX_BUFFER_UPLOAD_SIZE } from '../../constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineSimpleFileUploadEmptyFileError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
} from '../../errors/storage-engine.errors.ts';
import { validateSimpleFileUploadSize } from './simple-file-upload.ts';

describe('validateSimpleFileUploadSize', () => {
    test.each([1, MAX_BUFFER_UPLOAD_SIZE])('accepts a buffer of %i bytes', (size) => {
        // ARRANGE
        // ACT
        const actual = validateSimpleFileUploadSize(Buffer.alloc(size));

        // ASSERT
        expect(actual).toBeUndefined();
    });

    test('rejects a zero-byte buffer', () => {
        // ARRANGE
        // ACT
        const act = validateSimpleFileUploadSize.bind(undefined, Buffer.alloc(0));

        // ASSERT
        expect(act).toThrow(StorageEngineSimpleFileUploadEmptyFileError);
    });

    test('rejects a buffer one byte beyond the maximum', () => {
        // ARRANGE
        // ACT
        const act = validateSimpleFileUploadSize.bind(
            undefined,
            Buffer.alloc(MAX_BUFFER_UPLOAD_SIZE + 1)
        );

        // ASSERT
        expect(act).toThrow(StorageEngineSimpleFileUploadExceedsMaxSizeError);
    });
});
