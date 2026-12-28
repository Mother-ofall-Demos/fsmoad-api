import { createHash } from 'node:crypto';
import { constants, createWriteStream } from 'node:fs';
import {
    link,
    lstat,
    mkdir,
    mkdtemp,
    open,
    readFile,
    rm,
    stat,
    unlink,
    writeFile,
} from 'node:fs/promises';
import path from 'node:path';
import { Readable } from 'node:stream';
import { pipeline } from 'node:stream/promises';

import type { ZodType } from 'zod';

import {
    STORAGE_GENERATOR_FILE_CHECKSUM_DIGEST,
    STORAGE_GENERATOR_FILE_CHECKSUM_HASH_ALGORITHM,
} from '../../../domain/constants/storage-engine/generator.contants.ts';
import {
    STORAGE_ENGINE_FANOUT_DIRECTORY_CREATE_PATH_MODE,
    STORAGE_ENGINE_FANOUT_DIRECTORY_LEVEL_1,
    STORAGE_ENGINE_FANOUT_DIRECTORY_LEVEL_2,
    STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES,
    STORAGE_ENGINE_MERGE_UPLOAD_PARTS_READ_STREAM_HIGH_WATER_MARK,
    STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_FLAGS,
    STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_FLUSH,
    STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_HIGH_WATER_MARK,
    STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_MODE,
    STORAGE_ENGINE_OBJECTS_DIRECTORY,
    STORAGE_ENGINE_PUBLISH_OBJECT_FILE_FLAG,
    STORAGE_ENGINE_PUBLISH_OBJECT_FILE_FLUSH,
    STORAGE_ENGINE_PUBLISH_OBJECT_FILE_MODE,
    STORAGE_ENGINE_READ_RANGE_HIGH_WATER_MARK,
} from '../../../domain/constants/storage-engine/handler.constants.ts';
import { MAX_BUFFER_UPLOAD_SIZE } from '../../../domain/constants/storage-engine/simple-file-upload.constants.ts';
import {
    StorageEngineByteRangeExceedsMaxSizeError,
    StorageEngineInvalidByteRangeError,
    StorageEngineInvalidMergedUploadFileError,
    StorageEngineInvalidObjectNameError,
    StorageEngineInvalidUploadPartCountError,
    StorageEngineObjectNotFoundError,
    StorageEngineReleasedUploadVerificationError,
    StorageEngineSimpleFileUploadExceedsMaxSizeError,
    StorageEngineUploadMergePartsFailedError,
    StorageEngineUploadPartsMissingError,
} from '../../../domain/errors/storage-engine.errors.ts';
import type { StorageGeneratorPort } from '../../../domain/ports/storage/generator.port.ts';
import type {
    StorageEnginePort,
    StoragePartition,
    UploadReleaseEvidence,
} from '../../../domain/ports/storage/handler.port.ts';
import { IdSchema } from '../../../domain/schemas/id.schema.ts';
import { StorageObjectNameSchema } from '../../../domain/schemas/storage-engine/object.schema.ts';
import { UploadSessionFileChunkObjectIdSchema } from '../../../domain/schemas/upload-session/file-chunk.schema.ts';
import type { FileContentByteRange } from '../../../domain/types/storage-engine/file-content-byte-range.types.ts';
import { assertStorageVolume } from './storage-volume.ts';

function hasErrorCode(error: unknown, code: string): boolean {
    return error instanceof Error && 'code' in error && error.code === code;
}

function ignoreMissingPath(error: unknown): undefined {
    if (!hasErrorCode(error, 'ENOENT')) throw error;
}

function rethrowMissingUploadPart(error: unknown): never {
    if (hasErrorCode(error, 'ENOENT')) throw new StorageEngineUploadPartsMissingError();
    throw error;
}

interface PartitionDirectory {
    readonly path: string;
    readonly objectNameSchema: ZodType<string>;
    /**
     * controls whether files are spread across two directory levels derived from the object ID.
     *
     * `object` --> used fanout. An ID starting with 550e is stored under the path `objects/55/0e/...`.
     * `staging` --> stores each part directly under the path `staging/<uploadId>/...`
     */
    readonly usesFanout: boolean;
    ready?: Promise<void>;
    initializationBoundary?: string;
}

export class LocalStorageEngineService implements StorageEnginePort {
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly stagingPartition: PartitionDirectory;
    private readonly objectsPartition: PartitionDirectory;
    private readonly requiredVolume?: string;

    constructor({
        storageGeneratorService,
        storagePath,
        requireVolume = false,
    }: {
        storageGeneratorService: StorageGeneratorPort;
        storagePath: string;
        requireVolume?: boolean;
    }) {
        this.storageGeneratorService = storageGeneratorService;
        this.requiredVolume = requireVolume ? storagePath : undefined;

        // inside constructor there are the definitions of the local storage engine contracts
        this.stagingPartition = {
            path: path.resolve(storagePath, 'staging'),
            objectNameSchema: UploadSessionFileChunkObjectIdSchema,
            usesFanout: false,
        };
        this.objectsPartition = {
            path: path.resolve(storagePath, STORAGE_ENGINE_OBJECTS_DIRECTORY),
            objectNameSchema: StorageObjectNameSchema,
            usesFanout: true,
        };
    }

    /** Writes the file under the given object name and fails if that name already exists. */
    async write(file: Buffer, objectName: string, partition: StoragePartition): Promise<void> {
        if (this.requiredVolume) await assertStorageVolume(this.requiredVolume);
        const directory = this.getPartitionDirectory(partition);
        const objectPath = this.resolveObjectPath(objectName, directory);
        if (file.length > MAX_BUFFER_UPLOAD_SIZE) {
            throw new StorageEngineSimpleFileUploadExceedsMaxSizeError();
        }
        await this.ensureDirectory(directory, path.dirname(objectPath));
        await this.publishObject(objectPath, (temporaryPath) =>
            writeFile(temporaryPath, file, {
                flag: STORAGE_ENGINE_PUBLISH_OBJECT_FILE_FLAG,
                mode: STORAGE_ENGINE_PUBLISH_OBJECT_FILE_MODE,
                flush: STORAGE_ENGINE_PUBLISH_OBJECT_FILE_FLUSH,
            })
        );
    }

    /** Publish a flushed file atomically and roll back only destinations owned by this write. */
    private async publishObject(
        objectPath: string,
        writeTemporaryFile: (temporaryPath: string) => Promise<void>
    ): Promise<void> {
        const objectDirectory = path.dirname(objectPath);
        const temporaryDirectory = await mkdtemp(path.join(objectDirectory, '.publish-'));
        const temporaryPath = path.join(temporaryDirectory, 'object');
        const removeTemporaryDirectory = () =>
            rm(temporaryDirectory, { recursive: true, force: true });
        let published = false;
        let temporaryDirectoryRemoved = false;

        try {
            await writeTemporaryFile(temporaryPath);
            // A successful link establishes ownership of the destination for rollback.
            await link(temporaryPath, objectPath);
            published = true;

            await removeTemporaryDirectory();
            temporaryDirectoryRemoved = true;
            await this.syncDirectory(objectDirectory);
        } catch (error) {
            const cleanupErrors: unknown[] = [];
            if (!temporaryDirectoryRemoved) {
                await removeTemporaryDirectory().catch((cleanupError: unknown) => {
                    cleanupErrors.push(cleanupError);
                });
            }
            if (published) {
                await this.removeObjectPath(objectPath).catch((cleanupError: unknown) => {
                    cleanupErrors.push(cleanupError);
                });
            }
            if (cleanupErrors.length > 0) {
                throw new AggregateError(
                    [error, ...cleanupErrors],
                    'Object publication and cleanup failed'
                );
            }
            throw error;
        }
    }

    /** Reads a file from the local storage engine. Returns only buffer containing the file content. */
    async read(objectName: string, partition: StoragePartition): Promise<Buffer> {
        // resolve path for the object in the local storage engine
        const objectPath = this.resolveObjectPath(
            objectName,
            this.getPartitionDirectory(partition)
        );

        try {
            // read the file here and return its content as a buffer
            const objectFileBuffer = await readFile(objectPath);

            return objectFileBuffer;
        } catch (error) {
            if (hasErrorCode(error, 'ENOENT')) {
                throw new StorageEngineObjectNotFoundError();
            }
            throw error;
        }
    }

    async readRange(
        objectName: string,
        partition: StoragePartition,
        { initialByte, lastByte }: Required<FileContentByteRange>
    ): Promise<Readable> {
        const objectPath = this.resolveObjectPath(
            objectName,
            this.getPartitionDirectory(partition)
        );
        if (initialByte < 0n || lastByte < initialByte) {
            throw new StorageEngineInvalidByteRangeError();
        }

        const sizeBytes = lastByte - initialByte + 1n;
        if (sizeBytes > BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES)) {
            throw new StorageEngineByteRangeExceedsMaxSizeError();
        }

        return Readable.from(this.readRangeChunks(objectPath, initialByte, lastByte), {
            objectMode: false,
            highWaterMark: STORAGE_ENGINE_READ_RANGE_HIGH_WATER_MARK,
        });
    }

    private async *readRangeChunks(
        objectPath: string,
        initialByte: bigint,
        lastByte: bigint
    ): AsyncGenerator<Buffer, void, unknown> {
        const file = await open(objectPath, 'r').catch((error: unknown) => {
            if (hasErrorCode(error, 'ENOENT')) throw new StorageEngineObjectNotFoundError();
            throw error;
        });

        try {
            const metadata = await file.stat({ bigint: true });
            if (!metadata.isFile() || lastByte >= metadata.size) {
                throw new StorageEngineInvalidByteRangeError();
            }
            let position = initialByte;
            while (position <= lastByte) {
                const buffer = Buffer.alloc(
                    Math.min(
                        Number(lastByte - position + 1n),
                        STORAGE_ENGINE_READ_RANGE_HIGH_WATER_MARK
                    )
                );
                const { bytesRead } = await file.read(buffer, 0, buffer.length, position);
                if (bytesRead === 0) {
                    throw new StorageEngineInvalidByteRangeError();
                }

                position += BigInt(bytesRead);

                yield buffer.subarray(0, bytesRead);
            }
        } finally {
            await file.close();
        }
    }

    async remove(objectName: string, partition: StoragePartition): Promise<void> {
        if (this.requiredVolume) await assertStorageVolume(this.requiredVolume);
        const objectPath = this.resolveObjectPath(
            objectName,
            this.getPartitionDirectory(partition)
        );
        await this.removeObjectPath(objectPath);
    }

    private async removeObjectPath(objectPath: string): Promise<void> {
        try {
            await unlink(objectPath);
        } catch (error) {
            if (hasErrorCode(error, 'ENOENT')) {
                return;
            }
            throw error;
        }

        // always sync the directory containing the removed object to ensure the filesystem state is consistent
        await this.syncDirectory(path.dirname(objectPath));
    }

    /** Merge a finalized set of staged parts and return the path to the complete staging file. */
    async mergeUploadParts(uploadId: string, totalParts: number): Promise<string> {
        return this.mergeParts(uploadId, totalParts, false);
    }

    async prepareUpload(uploadId: string, totalParts: number): Promise<UploadReleaseEvidence> {
        const mergedPath = await this.mergeParts(uploadId, totalParts, true);
        return this.verifyUploadFile(mergedPath);
    }

    private async mergeParts(
        uploadId: string,
        totalParts: number,
        preparingRelease: boolean
    ): Promise<string> {
        if (this.requiredVolume) await assertStorageVolume(this.requiredVolume);
        if (!IdSchema.safeParse(uploadId).success) {
            throw new StorageEngineInvalidObjectNameError();
        }
        if (!Number.isSafeInteger(totalParts) || totalParts < (preparingRelease ? 0 : 1)) {
            throw new StorageEngineInvalidUploadPartCountError();
        }

        const uploadDirectory = path.join(this.stagingPartition.path, uploadId);
        if (totalParts === 0) {
            await this.ensureDirectory(this.stagingPartition, uploadDirectory);
        } else {
            const uploadDirectoryStats =
                await lstat(uploadDirectory).catch(rethrowMissingUploadPart);
            if (!uploadDirectoryStats.isDirectory()) {
                throw new StorageEngineUploadMergePartsFailedError();
            }
        }

        const mergedPath = path.join(
            this.stagingPartition.path,
            this.storageGeneratorService.generateFileMergedName(uploadId)
        );
        if (preparingRelease) {
            // No release intent exists yet. A rolled-back preparation can leave this file behind.
            await this.removeObjectPath(mergedPath);
        }
        // Keep the merged filename private until every part has been read and the output flushed.
        await this.publishObject(mergedPath, (temporaryPath) =>
            pipeline(
                this.readParts(uploadId, totalParts),
                createWriteStream(temporaryPath, {
                    flags: STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_FLAGS,
                    mode: STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_MODE,
                    highWaterMark: STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_HIGH_WATER_MARK,
                    flush: STORAGE_ENGINE_MERGE_UPLOAD_PARTS_WRITE_STREAM_FLUSH,
                })
            )
        );
        return mergedPath;
    }

    /** Publish the merged upload under its final object name, then remove its staging entries. */
    async releaseUpload(
        uploadId: string,
        objectName: string,
        expected?: UploadReleaseEvidence
    ): Promise<void> {
        if (this.requiredVolume) await assertStorageVolume(this.requiredVolume);
        if (!IdSchema.safeParse(uploadId).success) {
            throw new StorageEngineInvalidObjectNameError();
        }

        const objectPath = this.resolveObjectPath(objectName, this.objectsPartition);
        const stagedPath = path.join(
            this.stagingPartition.path,
            this.storageGeneratorService.generateFileMergedName(uploadId)
        );
        const partsDirectory = path.join(this.stagingPartition.path, uploadId);
        const stagedFile = await lstat(stagedPath, { bigint: true }).catch(ignoreMissingPath);

        if (stagedFile === undefined) {
            if (expected === undefined) throw new StorageEngineObjectNotFoundError();
            await this.recoverReleasedUpload(objectPath, expected);
            return this.cleanupReleasedUpload(partsDirectory);
        }
        if (!stagedFile.isFile()) throw new StorageEngineInvalidMergedUploadFileError();
        if (expected !== undefined) await this.verifyUploadFile(stagedPath, expected);

        const objectDirectory = path.dirname(objectPath);
        await this.ensureDirectory(this.objectsPartition, objectDirectory);
        try {
            await link(stagedPath, objectPath);
        } catch (error) {
            if (!hasErrorCode(error, 'EEXIST')) throw error;

            // Resume cleanup if a previous attempt already linked this exact staged inode.
            const linkedFile = await lstat(objectPath, { bigint: true });
            if (linkedFile.dev !== stagedFile.dev || linkedFile.ino !== stagedFile.ino) throw error;
        }
        await this.syncDirectory(objectDirectory);
        await this.cleanupReleasedUpload(partsDirectory, stagedPath);
    }

    async deleteUploadParts(uploadId: string): Promise<void> {
        if (this.requiredVolume) await assertStorageVolume(this.requiredVolume);
        if (!IdSchema.safeParse(uploadId).success) {
            throw new StorageEngineInvalidObjectNameError();
        }
        const partsDirectory = path.join(this.stagingPartition.path, uploadId);
        const mergedPath = path.join(
            this.stagingPartition.path,
            this.storageGeneratorService.generateFileMergedName(uploadId)
        );
        await rm(partsDirectory, { recursive: true, force: true });
        await unlink(mergedPath).catch(ignoreMissingPath);
        await this.syncDirectory(this.stagingPartition.path).catch(ignoreMissingPath);
    }

    private async cleanupReleasedUpload(
        partsDirectory: string,
        stagedPath?: string
    ): Promise<void> {
        // Keep the staged link until the parts are gone so a failed removal can be retried.
        await rm(partsDirectory, { recursive: true, force: true });
        if (stagedPath !== undefined) {
            await unlink(stagedPath).catch(ignoreMissingPath);
            await this.syncDirectory(this.stagingPartition.path);
            return;
        }
        // Recovery already synced the storage root, which also persists a missing staging entry.
        await this.syncDirectory(this.stagingPartition.path).catch(ignoreMissingPath);
    }

    /** Reverify a final-only file against the persisted publish intent and repeat the durability barriers. */
    private async recoverReleasedUpload(
        objectPath: string,
        expected: UploadReleaseEvidence
    ): Promise<void> {
        await this.verifyUploadFile(objectPath, expected, true);

        const objectDirectory = path.dirname(objectPath);
        await this.syncDirectory(objectDirectory);
        await this.syncDirectory(path.dirname(objectDirectory));
        await this.syncDirectory(this.objectsPartition.path);
        await this.syncDirectory(path.dirname(this.objectsPartition.path));
    }

    private async verifyUploadFile(
        objectPath: string,
        expected?: UploadReleaseEvidence,
        finalOnly = false
    ): Promise<UploadReleaseEvidence> {
        const file = await open(
            objectPath,
            constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
        ).catch((error: unknown) => {
            if (hasErrorCode(error, 'ENOENT')) throw new StorageEngineObjectNotFoundError();
            throw error;
        });

        try {
            const original = await file.stat({ bigint: true });
            if (
                !original.isFile() ||
                (finalOnly && original.nlink !== 1n) ||
                (expected !== undefined && original.size !== expected.sizeBytes)
            ) {
                throw new StorageEngineReleasedUploadVerificationError();
            }

            const digest = createHash(STORAGE_GENERATOR_FILE_CHECKSUM_HASH_ALGORITHM);
            const buffer = Buffer.alloc(
                STORAGE_ENGINE_MERGE_UPLOAD_PARTS_READ_STREAM_HIGH_WATER_MARK
            );
            let sizeBytes = 0n;
            for (
                let read = await file.read(buffer);
                read.bytesRead > 0;
                read = await file.read(buffer)
            ) {
                digest.update(buffer.subarray(0, read.bytesRead));
                sizeBytes += BigInt(read.bytesRead);
            }
            const checksumSha256 = digest.digest(STORAGE_GENERATOR_FILE_CHECKSUM_DIGEST);
            if (
                sizeBytes !== original.size ||
                (expected !== undefined && checksumSha256 !== expected.checksumSha256.toLowerCase())
            ) {
                throw new StorageEngineReleasedUploadVerificationError();
            }

            // Check that the name still points to the verified inode and that its bytes stayed stable.
            const current = await lstat(objectPath, { bigint: true });
            const fields = ['dev', 'ino', 'size', 'mtimeNs', 'ctimeNs', 'nlink'] as const;
            if (!fields.every((field) => current[field] === original[field])) {
                throw new StorageEngineReleasedUploadVerificationError();
            }
            await file.sync();
            return { sizeBytes, checksumSha256 };
        } finally {
            await file.close();
        }
    }

    /** Yield parts in numeric order with one open file at a time and pipeline backpressure. */
    private async *readParts(
        uploadId: string,
        totalParts: number
    ): AsyncGenerator<Buffer, void, unknown> {
        for (let partNumber = 1; partNumber <= totalParts; partNumber++) {
            const partObjectId = this.storageGeneratorService.generateFileStagePartObjectId(
                uploadId,
                this.storageGeneratorService.generateFileStagePartName(partNumber)
            );
            const partPath = this.resolveObjectPath(partObjectId, this.stagingPartition);
            // Validate the opened file itself. Nonblocking open avoids waiting on a FIFO.
            const part = await open(
                partPath,
                constants.O_RDONLY | constants.O_NOFOLLOW | constants.O_NONBLOCK
            ).catch(rethrowMissingUploadPart);

            try {
                const partStats = await part.stat();
                if (!partStats.isFile()) {
                    throw new StorageEngineUploadMergePartsFailedError();
                }
                yield* part.createReadStream({
                    highWaterMark: STORAGE_ENGINE_MERGE_UPLOAD_PARTS_READ_STREAM_HIGH_WATER_MARK,
                });
            } finally {
                // Close even when file validation fails or the pipeline stops consuming the stream.
                await part.close();
            }
        }
    }

    private getPartitionDirectory(partition: StoragePartition): PartitionDirectory {
        return partition === 'staging' ? this.stagingPartition : this.objectsPartition;
    }

    private resolveObjectPath(objectName: string, partition: PartitionDirectory): string {
        if (!partition.objectNameSchema.safeParse(objectName).success) {
            throw new StorageEngineInvalidObjectNameError();
        }

        if (!partition.usesFanout) {
            return path.join(partition.path, objectName);
        }

        // The validated name starts with the object ID, which determines the fanout.
        //
        // The contract of fan-out directories is that the first two characters of the object ID
        // determine the first-level directory, and the next two characters determine the second-level directory.
        return path.join(
            partition.path,
            objectName.slice(0, STORAGE_ENGINE_FANOUT_DIRECTORY_LEVEL_1),
            objectName.slice(
                STORAGE_ENGINE_FANOUT_DIRECTORY_LEVEL_1,
                STORAGE_ENGINE_FANOUT_DIRECTORY_LEVEL_2
            ),
            objectName
        );
    }

    private async ensureDirectory(
        partition: PartitionDirectory,
        directoryPath: string
    ): Promise<void> {
        partition.ready ??= this.initializePartitionDirectory(partition).catch((error: unknown) => {
            partition.ready = undefined;
            throw error;
        });
        await partition.ready;

        const parentDirectory = path.dirname(directoryPath);
        const hasIntermediateDirectory = parentDirectory !== partition.path;
        if (hasIntermediateDirectory) await this.createDirectory(parentDirectory);
        await this.createDirectory(directoryPath);

        // Persist directory entries, including entries left by another write.
        if (hasIntermediateDirectory) await this.syncDirectory(parentDirectory);
        await this.syncDirectory(partition.path);
    }

    private async initializePartitionDirectory(partition: PartitionDirectory): Promise<void> {
        // Keep the pre-creation boundary if mkdir or a parent sync fails partway through.
        const boundary = (partition.initializationBoundary ??= await this.findExistingAncestor(
            partition.path
        ));
        if (boundary === partition.path) {
            return;
        }

        await mkdir(partition.path, {
            recursive: true,
            mode: STORAGE_ENGINE_FANOUT_DIRECTORY_CREATE_PATH_MODE,
        });

        let directory = partition.path;
        while (directory !== boundary) {
            directory = path.dirname(directory);
            await this.syncDirectory(directory);
        }
    }

    private async findExistingAncestor(directory: string): Promise<string> {
        try {
            const statistics = await stat(directory);
            if (!statistics.isDirectory()) {
                throw Object.assign(new Error(`Storage path is not a directory: ${directory}`), {
                    code: 'EEXIST',
                });
            }
            return directory;
        } catch (error) {
            const parent = path.dirname(directory);
            if (!hasErrorCode(error, 'ENOENT') || parent === directory) {
                throw error;
            }
            return this.findExistingAncestor(parent);
        }
    }

    private async createDirectory(directory: string): Promise<void> {
        try {
            await mkdir(directory, { mode: STORAGE_ENGINE_FANOUT_DIRECTORY_CREATE_PATH_MODE });
        } catch (error) {
            if (!hasErrorCode(error, 'EEXIST')) {
                throw error;
            }
            const statistics = await stat(directory);
            if (!statistics.isDirectory()) {
                throw error;
            }
        }
    }

    private async syncDirectory(directoryPath: string): Promise<void> {
        const directoryHandle = await open(directoryPath, 'r');

        try {
            await directoryHandle.sync();
        } finally {
            await directoryHandle.close();
        }
    }
}
