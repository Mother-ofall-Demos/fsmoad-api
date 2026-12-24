import crypto from 'node:crypto';

import {
    STORAGE_ENGINE_UPLOAD_MERGED_EXTENSION,
    STORAGE_ENGINE_UPLOAD_MERGED_FILE_SUFFIX,
    STORAGE_GENERATOR_FILE_CHECKSUM_DIGEST,
    STORAGE_GENERATOR_FILE_CHECKSUM_HASH_ALGORITHM,
    STORAGE_GENERATOR_OBJECT_ID_SEPARATOR,
    STORAGE_GENERATOR_STAGE_PART_CONSTANT_PREFIX,
    STORAGE_GENERATOR_STAGE_PART_CONSTANT_ROW_FORMAT,
    STORAGE_GENERATOR_STAGE_PART_CONSTANT_SUFFIX,
    STORAGE_GENERATOR_STAGE_PART_OBJECT_ID_SEPARATOR,
} from '../../../domain/constants/storage-engine/generator.contants.ts';
import type { StorageGeneratorPort } from '../../../domain/ports/storage/generator.port.ts';

export class StorageGeneratorService implements StorageGeneratorPort {
    /**
     * The system generates unique object IDs - System contract,
     * all the objects should be identified by their own unique UUIDs
     */
    generateObjectId(): string {
        return crypto.randomUUID();
    }

    /**
     * The final name of the file (object) that is saved in the system
     * is generated based on the object ID and the file ID.
     *
     * The contract is: `${objectId}_${fileId}`
     *
     */
    generateFinalSystemObjectId(objectId: string, fileId: string): string {
        return `${objectId}${STORAGE_GENERATOR_OBJECT_ID_SEPARATOR}${fileId}`;
    }

    /**
     * Generates a checksum for the given file.
     *
     * The contract is: SHA-256 hash of the file buffer.
     */
    generateFileChecksum(file: Buffer): string {
        return crypto
            .createHash(STORAGE_GENERATOR_FILE_CHECKSUM_HASH_ALGORITHM)
            .update(file)
            .digest(STORAGE_GENERATOR_FILE_CHECKSUM_DIGEST);
    }

    /**
     * Generates the stage part name for the given part row. It is used for
     * the upload parts that are staged before being finalized.
     *
     * The contract is: `upload-xxxxxxxxxx.part`
     */
    generateFileStagePartName(partRow: number): string {
        const partRowString = `${partRow}`;
        const row =
            STORAGE_GENERATOR_STAGE_PART_CONSTANT_ROW_FORMAT.slice(0, -partRowString.length) +
            partRowString;

        return `${STORAGE_GENERATOR_STAGE_PART_CONSTANT_PREFIX}${row}${STORAGE_GENERATOR_STAGE_PART_CONSTANT_SUFFIX}`;
    }

    /**
     * Generates the stage part object ID for the given upload ID and part stage name.
     *
     * The contract is: `${uploadId}/${partStageName}`
     */
    generateFileStagePartObjectId(uploadId: string, partStageName: string): string {
        return `${uploadId}${STORAGE_GENERATOR_STAGE_PART_OBJECT_ID_SEPARATOR}${partStageName}`;
    }

    /**
     * Generates the merged file name for the given upload ID.
     *
     * The contract is: `merged-${uploadId}.tmp`
     */
    generateFileMergedName(uploadId: string): string {
        return `${STORAGE_ENGINE_UPLOAD_MERGED_FILE_SUFFIX}${uploadId}${STORAGE_ENGINE_UPLOAD_MERGED_EXTENSION}`;
    }
}
