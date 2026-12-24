import type { FileContentDisposition } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';

export interface GetFileByIdContentHeadersCommand {
    applicationId: string;
    fileId: string;
    disposition: FileContentDisposition;
}
