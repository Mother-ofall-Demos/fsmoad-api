export const UPLOAD_SESSION_STATUS = {
    CREATED: 'created',
    UPLOADING: 'uploading',
    COMMITTING: 'committing',
    COMPLETED: 'completed',
    ABORTED: 'aborted',
    EXPIRED: 'expired',
    FAILED: 'failed',
} as const;

export type UploadSessionStatus =
    (typeof UPLOAD_SESSION_STATUS)[keyof typeof UPLOAD_SESSION_STATUS];
