import { FILE_CONTENT_BYTE_RANGE_MIME_TYPE } from '../../domain/constants/storage-engine/file-content.constants.ts';
import { STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES } from '../../domain/constants/storage-engine/handler.constants.ts';
import type { File } from '../../domain/entities/file/file.entity.ts';
import { StorageEngineInvalidByteRangeError } from '../../domain/errors/storage-engine.errors.ts';
import type { StorageEnginePort } from '../../domain/ports/storage/handler.port.ts';
import type { FileContentByteRange } from '../../domain/types/storage-engine/file-content-byte-range.types.ts';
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
    range: FileContentByteRange;
    disposition: FileContentDisposition;
    storageHandlerService: StorageEnginePort;
}): Promise<FileContentDTO> {
    const { initialByte } = range;
    let lastByte = range.lastByte;
    if (lastByte === undefined) {
        lastByte = initialByte + BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES) - 1n;
        if (lastByte >= file.sizeBytes.value) {
            lastByte = file.sizeBytes.value - 1n;
        }
    }
    if (initialByte < 0n || lastByte < initialByte || lastByte >= file.sizeBytes.value) {
        throw new StorageEngineInvalidByteRangeError();
    }

    const fileStream = await storageHandlerService.readRange(objectName, 'objects', {
        initialByte,
        lastByte,
    });

    return toFileContentDTO({
        fileBuffer: fileStream,
        mimeType: FILE_CONTENT_BYTE_RANGE_MIME_TYPE,
        sizeBytes: lastByte - initialByte + 1n,
        fileName: file.name.value,
        fileExtension: undefined,
        disposition,
    });
}
