import { STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES } from '../../domain/constants/storage-engine/handler.constants.ts';
import type { File } from '../../domain/entities/file/file.entity.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
} from '../../domain/errors/storage-engine.errors.ts';
import type { StorageGeneratorPort } from '../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../domain/ports/storage/handler.port.ts';
import { failure, type Result, success } from '../../domain/shared/result.shared.ts';
import type { FileContentRangeRequest } from '../../domain/types/storage-engine/file-content-byte-range.types.ts';
import type { FileContentDisposition } from '../../domain/types/storage-engine/file-content-disposition.types.ts';
import { type FileContentDTO, toFileContentDTO } from '../dtos/file/content/file-content.dto.ts';
import {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../responses/files.responses.ts';
import { readFileContentRange } from './read-file-content-range.ts';

export type FileContentResult<LookupFailure extends string = never> =
    | Result<FileContentDTO, typeof FILE_NOT_FOUND | typeof INSUFFICIENT_FILE_BYTES | LookupFailure>
    | {
          ok: false;
          reason: typeof FILE_CONTENT_BYTE_RANGE_INVALID | typeof FILE_CONTENT_BYTE_RANGE_REQUIRED;
          sizeBytes: bigint;
      };

export async function readFileContent({
    file,
    range,
    disposition,
    storageGeneratorService,
    storageHandlerService,
}: {
    file: File;
    range?: FileContentRangeRequest;
    disposition: FileContentDisposition;
    storageGeneratorService: StorageGeneratorPort;
    storageHandlerService: StorageEnginePort;
}): Promise<FileContentResult> {
    const sizeBytes = file.sizeBytes.value;
    if (!range && sizeBytes > BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES)) {
        return { ok: false, reason: FILE_CONTENT_BYTE_RANGE_REQUIRED, sizeBytes };
    }

    const objectName = storageGeneratorService.generateFinalSystemObjectId(
        file.objectId.value,
        file.id.value
    );
    if (range) {
        try {
            return success(
                await readFileContentRange({
                    file,
                    objectName,
                    range,
                    disposition,
                    storageHandlerService,
                })
            );
        } catch (error) {
            if (
                error instanceof StorageEngineInvalidByteRangeError ||
                error instanceof StorageEngineByteRangeExceedsMaxSizeError
            ) {
                return { ok: false, reason: FILE_CONTENT_BYTE_RANGE_INVALID, sizeBytes };
            }
            throw error;
        }
    }

    const fileBuffer = await storageHandlerService.read(objectName, 'objects');
    if (!fileBuffer) return failure(FILE_NOT_FOUND);
    if (BigInt(fileBuffer.length) !== sizeBytes) return failure(INSUFFICIENT_FILE_BYTES);

    return success(
        toFileContentDTO({
            fileBuffer,
            mimeType: file.mimeType.value,
            sizeBytes,
            fileName: file.name.value,
            fileExtension: file.extension.value,
            disposition,
        })
    );
}
