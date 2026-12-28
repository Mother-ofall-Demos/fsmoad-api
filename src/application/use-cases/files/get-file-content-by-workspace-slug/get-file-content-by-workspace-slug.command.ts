import type { FileContentRangeRequest } from '../../../../domain/types/storage-engine/file-content-byte-range.types.ts';
import type { FileContentDisposition } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export interface GetFileContentByWorkspaceSlugCommand {
    applicationId: string;
    workspaceSlug: string;
    fileName: string;
    disposition: FileContentDisposition;
    range?: FileContentRangeRequest;
}
