import { describe, expect, test } from 'vitest';

import { DomainError } from './domain.error.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
    StorageEngineInvalidMergedUploadFileError,
    StorageEngineInvalidObjectNameError,
    StorageEngineInvalidUploadPartCountError,
    StorageEngineObjectNotFoundError,
    StorageEngineReleasedUploadVerificationError,
    StorageEngineSimpleFileUploadEmptyFileError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
    StorageEngineSimpleFileUploadFieldsLimitExceededError,
    StorageEngineSimpleFileUploadFilesLimitExceededError,
    StorageEngineSimpleFileUploadInvalidFileFieldError,
    StorageEngineSimpleFileUploadInvalidFileStreamError,
    StorageEngineSimpleFileUploadInvalidMultipartContentTypeError,
    StorageEngineSimpleFileUploadInvalidMultipartError,
    StorageEngineSimpleFileUploadMissingFileError,
    StorageEngineSimpleFileUploadMissingUploadError,
    StorageEngineSimpleFileUploadPartsLimitExceededError,
    StorageEngineUploadMergePartsFailedError,
    StorageEngineUploadPartsMissingError,
} from './storage-engine.errors.ts';

describe('storage engine errors', () => {
    test.each([
        {
            ErrorType: StorageEngineSimpleFileUploadEmptyFileError,
            message: 'The provided file is empty.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadExceedsMaxSizeError,
            message:
                'The provided file exceeds the maximum allowed size. Maximum allowed size is 5 MiB.',
            statusCode: 413,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadInvalidMultipartError,
            message: 'Invalid multipart payload.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadInvalidMultipartContentTypeError,
            message: 'Invalid multipart content type.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadMissingFileError,
            message: 'No file was provided for upload. Exactly one file is required.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadInvalidFileFieldError,
            message: 'Invalid file field.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadInvalidFileStreamError,
            message: 'Invalid file stream.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadFilesLimitExceededError,
            message:
                'The maximum number of uploaded files has been exceeded. Only one file could be uploaded per request.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadFieldsLimitExceededError,
            message: 'Additional fields are not allowed.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadPartsLimitExceededError,
            message: 'Too many multipart parts submitted.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineSimpleFileUploadMissingUploadError,
            message: 'No file was uploaded.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineInvalidObjectNameError,
            message: 'Invalid object name format.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineObjectNotFoundError,
            message: 'Object/file not found.',
            statusCode: 404,
        },
        {
            ErrorType: StorageEngineByteRangeExceedsMaxSizeError,
            message: 'The requested byte range exceeds the maximum allowed size of 5 MiB.',
            statusCode: 416,
        },
        {
            ErrorType: StorageEngineInvalidByteRangeError,
            message: 'The requested byte range is invalid or extends beyond the file content.',
            statusCode: 416,
        },
        {
            ErrorType: StorageEngineUploadPartsMissingError,
            message: 'Missing upload parts.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineInvalidUploadPartCountError,
            message: 'The upload part count must be a positive integer of at most ten digits.',
            statusCode: 400,
        },
        {
            ErrorType: StorageEngineUploadMergePartsFailedError,
            message: 'Failed to merge upload parts.',
            statusCode: 500,
        },
        {
            ErrorType: StorageEngineInvalidMergedUploadFileError,
            message: 'Merged upload must be a regular file',
            statusCode: 500,
        },
        {
            ErrorType: StorageEngineReleasedUploadVerificationError,
            message: 'Could not verify the released upload.',
            statusCode: 500,
        },
    ])(
        '$ErrorType.name exposes its domain error contract',
        ({ ErrorType, message, statusCode }) => {
            // ARRANGE
            // ACT
            const error = new ErrorType();

            // ASSERT
            expect(error).toBeInstanceOf(DomainError);
            expect(error).toMatchObject({
                name: ErrorType.name,
                message,
                statusCode,
            });
        }
    );
});
