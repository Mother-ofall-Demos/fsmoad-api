export const UPLOAD_SESSION_CHUNK_STATUS = {
    CREATED: 'created',
    UPLOADING: 'uploading',
    COMPLETED: 'completed',
    ABORTED: 'aborted',
    FAILED: 'failed',
} as const;

export type UploadSessionChunkStatus =
    (typeof UPLOAD_SESSION_CHUNK_STATUS)[keyof typeof UPLOAD_SESSION_CHUNK_STATUS];
