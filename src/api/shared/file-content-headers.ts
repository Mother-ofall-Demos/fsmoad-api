import type { FileContentHeadersDTO } from '../../application/dtos/file/content/file-content-headers.dto.ts';
import {
    FILE_CONTENT_EMBEDDED_HEADERS,
    FILE_CONTENT_FSMOAD_HEADERS,
} from '../../domain/constants/storage-engine/file-content.constants.ts';

export function toFileContentResponseHeaders(
    headers: FileContentHeadersDTO
): Record<string, string> {
    return {
        [FILE_CONTENT_EMBEDDED_HEADERS.CONTENT_TYPE]: headers.content.contentType,
        [FILE_CONTENT_EMBEDDED_HEADERS.CONTENT_LENGTH]: headers.content.contentLength.toString(),
        [FILE_CONTENT_EMBEDDED_HEADERS.CONTENT_DISPOSITION]: headers.content.contentDisposition,
        [FILE_CONTENT_EMBEDDED_HEADERS.X_CONTENT_TYPE_OPTIONS]: headers.content.xContentTypeOptions,
        [FILE_CONTENT_EMBEDDED_HEADERS.CACHE_CONTROL]: headers.content.cacheControl,
        [FILE_CONTENT_FSMOAD_HEADERS.FILE_MIME_TYPE]: headers.fsmoad.fileMimeType,
        ...(headers.fsmoad.fileExtension === undefined
            ? {}
            : { [FILE_CONTENT_FSMOAD_HEADERS.FILE_EXTENSION]: headers.fsmoad.fileExtension }),
        [FILE_CONTENT_FSMOAD_HEADERS.FILE_NAME]: headers.fsmoad.fileName,
        [FILE_CONTENT_FSMOAD_HEADERS.FULL_FILE_NAME]: headers.fsmoad.fullFileName,
    };
}
