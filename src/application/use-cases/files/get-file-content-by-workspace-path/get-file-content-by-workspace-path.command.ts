import type { FileContentByteRange } from '../../../../domain/types/storage-engine/file-content-byte-range.types.ts';
import type { FileContentDisposition } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export interface GetFileContentByWorkspacePathCommand {
    applicationId: string;
    workspaceSlug: string;
    namespace: string;
    fileName: string;
    disposition: FileContentDisposition;
    range?: FileContentByteRange;
}
