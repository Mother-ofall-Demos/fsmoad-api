import type { BUFFER_UPLOAD_CONTENT_TYPES } from '../../../../domain/types/storage-engine/simple-file-upload/content-types.types.ts';

interface UploadSimpleFileData {
    applicationId: string;
    workspaceId: string;
    name: string;
    namespace: string;
    buffer: Buffer;
    autoConfigName?: boolean;
}

export type UploadSimpleFileCommand = UploadSimpleFileData &
    (
        | { contentType: typeof BUFFER_UPLOAD_CONTENT_TYPES.BINARY; mimeType: string }
        | { contentType: typeof BUFFER_UPLOAD_CONTENT_TYPES.MULTIPART }
    );
