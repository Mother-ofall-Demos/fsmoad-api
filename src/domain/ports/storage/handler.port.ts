import type { Readable } from 'node:stream';

import type { FileContentByteRange } from '../../types/storage-engine/file-content-byte-range.types.ts';

export type StoragePartition = 'staging' | 'objects';

/** Content verified for this upload and destination and persisted before release. */
export interface UploadReleaseEvidence {
    readonly sizeBytes: bigint;
    readonly checksumSha256: string;
}

export interface StorageEnginePort {
    write(file: Buffer, objectName: string, partition: StoragePartition): Promise<void>;
    remove(objectName: string, partition: StoragePartition): Promise<void>;
    read(objectName: string, partition: StoragePartition): Promise<Buffer>;
    /**
     * Stream an inclusive range of at most 5 MiB. Invalid bounds and oversized ranges throw.
     * The file opens lazily; missing files, ranges past EOF and I/O errors fail the stream.
     * Consume or destroy the stream to release its file handle.
     */
    readRange(
        objectName: string,
        partition: StoragePartition,
        range: Required<FileContentByteRange>
    ): Promise<Readable>;
    mergeUploadParts(uploadId: string, totalParts: number): Promise<string>;
    /** Merge and verify staging while the caller holds the upload lock and has no release intent. */
    prepareUpload(uploadId: string, totalParts: number): Promise<UploadReleaseEvidence>;
    /** Supply persisted evidence so release can resume after the staged link is removed. */
    releaseUpload(
        uploadId: string,
        objectName: string,
        expected?: UploadReleaseEvidence
    ): Promise<void>;
    /** Remove the parts directory and merged staging file after committing the aborted state; safe to retry. */
    deleteUploadParts(uploadId: string): Promise<void>;
}
