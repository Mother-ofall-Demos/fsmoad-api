import { UPLOAD_SESSION_STATUS } from '../types/upload-session/session-status.types.ts';

export const MAXIMUM_FILE_CHUNK_SIZE_BYTES = 5 * 1024 * 1024; // 5 MB
export const DEFAULT_UPLOAD_SESSION_STATUS = UPLOAD_SESSION_STATUS.CREATED;
export const DEFAULT_FILE_CHUNK_TOTAL_COMMITTED_OFFSET = 0n;

export const UPLOAD_COMMITTED_OFFSET_HEADERS = {
    UPLOAD_COMMITTED_OFFSET: 'Upload-Offset',
    UPLOAD_LENGTH: 'Upload-Length',
};
