import type { ParsedUpload } from '../../domain/schemas/storage-engine/simple-file-upload.schema.ts';
import { validateSimpleFileUploadSize } from '../../domain/shared/storage-engine/simple-file-upload.ts';

export function parseBinaryUpload(buffer: Buffer): ParsedUpload {
    // validate the file size
    validateSimpleFileUploadSize(buffer);

    return {
        buffer,
        sizeBytes: buffer.length,
    };
}
