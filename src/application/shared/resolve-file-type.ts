import { fileTypeFromBuffer } from 'file-type';
import mime from 'mime';

import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';

export type FileTypeInput =
    | { contentType: typeof BUFFER_UPLOAD_CONTENT_TYPES.BINARY; mimeType: string }
    | { contentType: typeof BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART; buffer: Buffer };

export async function resolveFileType(
    file?: FileTypeInput,
    givenMimeType?: string
): Promise<{ mimeType: string; extension: string } | undefined> {
    if (file) {
        if (file.contentType === BUFFER_UPLOAD_CONTENT_TYPES.BINARY) {
            const mimeType = file.mimeType.toLowerCase();
            const extension = mime.getExtension(mimeType);
            return extension ? { mimeType, extension } : undefined;
        }

        try {
            const detected = await fileTypeFromBuffer(file.buffer);
            return detected && { mimeType: detected.mime, extension: detected.ext };
        } catch {
            // Malformed file data can prevent detection.
            return;
        }
    }

    // not file provided, try to use givenMimeType if available
    if (givenMimeType) {
        const mimeType = givenMimeType.toLowerCase();
        const extension = mime.getExtension(mimeType);
        return extension ? { mimeType, extension } : undefined;
    }
}
