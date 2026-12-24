export const FILE_STATUS = {
    PENDING: 'pending',
    PROCESSING: 'processing',
    READY: 'READY',
    FAILED: 'failed',
    DELETED: 'deleted',
} as const;

export type FileStatus = (typeof FILE_STATUS)[keyof typeof FILE_STATUS];
