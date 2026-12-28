import {
    FILE_CONTENT_DEFAULT_CACHE_CONTROL,
    FILE_X_CONTENT_TYPE_OPTIONS_DEFAULT_VALUE,
} from '../../../../domain/constants/storage-engine/file-content.constants.ts';
import {
    FILE_CONTENT_DISPOSITION,
    type FileContentDisposition,
} from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import { formatAttachmentContentDispositionHeader } from '../../../shared/content-disposition.ts';

const inlineTypes = new Set([
    'image/png',
    'image/jpeg',
    'image/gif',
    'image/webp',
    'image/avif',
    'text/plain',
]);

export interface FileContentHeadersDTOInput {
    mimeType: string;
    sizeBytes: bigint;
    fileName: string;
    fileExtension?: string;
    disposition: FileContentDisposition;
}

export interface FileContentHeadersDTO {
    content: {
        contentType: string;
        contentLength: bigint;
        contentDisposition: string;
        xContentTypeOptions: string;
        cacheControl: string;
    };
    fsmoad: {
        fileMimeType: string;
        fileExtension: string | undefined;
        fileName: string;
        fullFileName: string;
    };
}

export function toFileContentHeadersDTO({
    mimeType,
    sizeBytes,
    fileName,
    fileExtension,
    disposition,
}: FileContentHeadersDTOInput): FileContentHeadersDTO {
    const fullFileName = fileExtension === undefined ? fileName : `${fileName}.${fileExtension}`;
    const effectiveDisposition = inlineTypes.has(mimeType.toLowerCase())
        ? disposition
        : FILE_CONTENT_DISPOSITION.ATTACHMENT;

    return {
        content: {
            contentType: mimeType,
            contentLength: sizeBytes,
            contentDisposition: formatAttachmentContentDispositionHeader(
                fullFileName,
                effectiveDisposition
            ),
            xContentTypeOptions: FILE_X_CONTENT_TYPE_OPTIONS_DEFAULT_VALUE,
            cacheControl: FILE_CONTENT_DEFAULT_CACHE_CONTROL,
        },
        fsmoad: {
            fileMimeType: mimeType,
            fileExtension,
            fileName,
            fullFileName,
        },
    };
}
