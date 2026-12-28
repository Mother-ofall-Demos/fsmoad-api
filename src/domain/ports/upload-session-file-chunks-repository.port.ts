import type { UpdateSessionFileChunk } from '../entities/upload-session/file-chunk.entity.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

export interface UploadProgress {
    /** End of the uninterrupted sequence of complete parts starting at byte zero. */
    resumeOffset: bigint;
    /** Sum of committed bytes, including parts beyond a gap. */
    committedBytes: bigint;
}

/** The upload ID must come from a session authorized for the current application. */
export interface UploadSessionFileChunksRepositoryPort extends PagePaginationRepositoryPort<
    UpdateSessionFileChunk,
    [],
    UpdateSessionFileChunk['uploadId']
> {
    /** Read a bounded interval without scanning earlier pages or counting the whole upload. */
    getPartRange(
        uploadId: UpdateSessionFileChunk['uploadId'],
        first: number,
        limit: number
    ): Promise<UpdateSessionFileChunk[]>;
    getCommittedBytes(uploadId: UpdateSessionFileChunk['uploadId']): Promise<bigint>;
    getUploadProgress(uploadId: UpdateSessionFileChunk['uploadId']): Promise<UploadProgress>;
    findByPartSign(
        uploadId: UpdateSessionFileChunk['uploadId'],
        partSign: UpdateSessionFileChunk['partSign']
    ): Promise<UpdateSessionFileChunk | null>;
    findByPartOffset(
        uploadId: UpdateSessionFileChunk['uploadId'],
        initialByte: UpdateSessionFileChunk['initialByte']
    ): Promise<UpdateSessionFileChunk | null>;
    /** Returns only the session's chunks that have committed bytes (totalCommittedOffset > 0). */
    getUploadPartsWithOffsetContent(
        uploadId: UpdateSessionFileChunk['uploadId']
    ): Promise<UpdateSessionFileChunk[]>;
    /** Inserts multiple file chunks in a single operation. */
    insertMany(chunks: UpdateSessionFileChunk[]): Promise<UpdateSessionFileChunk[]>;
    /** Persists status, committed offset, and completion time, retaining the original part and byte range. */
    update(
        uploadId: UpdateSessionFileChunk['uploadId'],
        chunk: UpdateSessionFileChunk
    ): Promise<UpdateSessionFileChunk>;
}
