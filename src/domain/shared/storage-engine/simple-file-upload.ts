import { MAX_BUFFER_UPLOAD_SIZE } from '../../constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineSimpleFileUploadEmptyFileError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
} from '../../errors/storage-engine.errors.ts';

export function validateSimpleFileUploadSize(buffer: Buffer): void {
    // validate that the file size is not empty
    if (buffer.length === 0) {
        throw new StorageEngineSimpleFileUploadEmptyFileError();
    }

    // validate that the file size does not exceed the maximum allowed size
    if (buffer.length > MAX_BUFFER_UPLOAD_SIZE) {
        throw new StorageEngineSimpleFileUploadExceedsMaxSizeError();
    }
}
