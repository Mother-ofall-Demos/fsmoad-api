import { fileTypeFromBuffer } from 'file-type';
import mime from 'mime';

import { BUFFER_UPLOAD_CONTENT_TYPES } from '../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';
import { Extension } from '../../domain/value-objects/file/extension.vo.ts';

export type FileTypeInput =
    | { contentType: typeof BUFFER_UPLOAD_CONTENT_TYPES.BINARY; mimeType: string }
    | { contentType: typeof BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART; buffer: Buffer };

export async function resolveFileType(
    file?: FileTypeInput,
    givenMimeType?: string
): Promise<{ mimeType: string; extension: string } | undefined> {
    if (file?.contentType === BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART) {
        try {
            const detected = await fileTypeFromBuffer(file.buffer);
            if (!detected || !Extension.isValid(detected.ext)) return;
            return { mimeType: detected.mime, extension: detected.ext };
        } catch {
            // Malformed file data can prevent detection.
            return;
        }
    }

    const mimeType = (file?.mimeType ?? givenMimeType)?.toLowerCase();
    if (!mimeType) return;
    const extension = mime.getExtension(mimeType);
    if (extension && Extension.isValid(extension)) return { mimeType, extension };
}
