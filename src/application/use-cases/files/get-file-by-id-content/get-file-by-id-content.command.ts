import type { FileContentRangeRequest } from '../../../../domain/types/storage-engine/file-content-byte-range.types.ts';
import type { FileContentDisposition } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export interface GetFileByIdContentCommand {
    applicationId: string;
    workspaceId?: string;
    fileId: string;
    disposition: FileContentDisposition;
    range?: FileContentRangeRequest;
}
