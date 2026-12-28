import { FILE_CONTENT_BYTE_RANGE_MIME_TYPE } from '../../domain/constants/storage-engine/file-content.constants.ts';
import { STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES } from '../../domain/constants/storage-engine/handler.constants.ts';
import type { File } from '../../domain/entities/file/file.entity.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
} from '../../domain/errors/storage-engine.errors.ts';
import type { StorageEnginePort } from '../../domain/ports/storage/handler.port.ts';
import type { FileContentRangeRequest } from '../../domain/types/storage-engine/file-content-byte-range.types.ts';
import type { FileContentDisposition } from '../../domain/types/storage-engine/file-content-disposition.types.ts';
import { type FileContentDTO, toFileContentDTO } from '../dtos/file/content/file-content.dto.ts';

export async function readFileContentRange({
    file,
    objectName,
    range,
    disposition,
    storageHandlerService,
}: {
    file: File;
    objectName: string;
    range: FileContentRangeRequest;
    disposition: FileContentDisposition;
    storageHandlerService: StorageEnginePort;
}): Promise<FileContentDTO> {
    const totalSize = file.sizeBytes.value;
    const maxLength = BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES);
    let initialByte: bigint;
    let requestedEnd: bigint;
    if ('suffixLength' in range) {
        initialByte = totalSize - range.suffixLength;
        if (initialByte < 0n) initialByte = 0n;
        requestedEnd = totalSize - 1n;
    } else {
        initialByte = range.initialByte;
        requestedEnd = range.lastByte ?? initialByte + maxLength - 1n;
    }
    const lastByte = requestedEnd >= totalSize ? totalSize - 1n : requestedEnd;
    if (initialByte < 0n || lastByte < initialByte) {
        throw new StorageEngineInvalidByteRangeError();
    }
    const sizeBytes = lastByte - initialByte + 1n;
    if (sizeBytes > maxLength) throw new StorageEngineByteRangeExceedsMaxSizeError();

    const fileStream = await storageHandlerService.readRange(objectName, 'objects', {
        initialByte,
        lastByte,
    });

    const content = toFileContentDTO({
        fileBuffer: fileStream,
        mimeType: FILE_CONTENT_BYTE_RANGE_MIME_TYPE,
        sizeBytes,
        fileName: file.name.value,
        fileExtension: undefined,
        disposition,
    });
    return { ...content, byteRange: { initialByte, lastByte, totalSize } };
}
