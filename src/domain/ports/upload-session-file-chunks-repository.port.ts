import type { UpdateSessionFileChunk } from '../entities/upload-session/file-chunk.entity.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

/** The upload ID must come from a session authorized for the current application. */
export interface UploadSessionFileChunksRepositoryPort extends PagePaginationRepositoryPort<
    UpdateSessionFileChunk,
    [],
    UpdateSessionFileChunk['uploadId']
> {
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
