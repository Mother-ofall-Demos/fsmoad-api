import type { Readable } from 'node:stream';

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
}

export function toFileContentDTO({ fileBuffer, ...headers }: FileContentDTOInput): FileContentDTO {
    return {
        fileBuffer,
        headers: toFileContentHeadersDTO(headers),
    };
}
