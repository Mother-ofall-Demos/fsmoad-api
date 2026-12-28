import type { Readable } from 'node:stream';

import type { FileContentByteRange } from '../../../../domain/types/storage-engine/file-content-byte-range.types.ts';
import {
    type FileContentHeadersDTO,
    type FileContentHeadersDTOInput,
    toFileContentHeadersDTO,
} from './file-content-headers.dto.ts';

export interface FileContentDTOInput extends FileContentHeadersDTOInput {
    fileBuffer: Buffer | Readable;
}

export interface FileContentDTO {
    fileBuffer: Buffer | Readable;
    headers: FileContentHeadersDTO;
    byteRange?: Required<FileContentByteRange> & { totalSize: bigint };
}

export function toFileContentDTO({ fileBuffer, ...headers }: FileContentDTOInput): FileContentDTO {
    return {
        fileBuffer,
        headers: toFileContentHeadersDTO(headers),
    };
}
