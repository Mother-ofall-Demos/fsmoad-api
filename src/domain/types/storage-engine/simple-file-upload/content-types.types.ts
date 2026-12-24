export const BUFFER_UPLOAD_CONTENT_TYPES = {
    BINARY: 'application/octet-stream',
    MULTIPART: 'multipart/form-data',
} as const;

export type SimpleUploadContentType =
    (typeof BUFFER_UPLOAD_CONTENT_TYPES)[keyof typeof BUFFER_UPLOAD_CONTENT_TYPES];
