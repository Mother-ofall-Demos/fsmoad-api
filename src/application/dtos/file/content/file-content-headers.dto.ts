import {
    FILE_CONTENT_DEFAULT_CACHE_CONTROL,
    FILE_X_CONTENT_TYPE_OPTIONS_DEFAULT_VALUE,
} from '../../../../domain/constants/storage-engine/file-content.constants.ts';
import type { FileContentDisposition } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import { formatAttachmentContentDispositionHeader } from '../../../shared/content-disposition.ts';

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

    return {
        content: {
            contentType: mimeType,
            contentLength: sizeBytes,
            contentDisposition: formatAttachmentContentDispositionHeader(fullFileName, disposition),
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
