import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { UploadSessionFileChunkDTO } from '../../../dtos/upload-session/file-chunk.dto.ts';
import type {
    UPLOAD_SESSION_NOT_FOUND,
    UPLOAD_SESSION_PART_NOT_FOUND,
} from '../../../responses/upload-sessions.responses.ts';

export const UPLOAD_SESSION_CANNOT_ACCEPT_PART = 'upload_session_cannot_accept_part';
export const INVALID_UPLOAD_SESSION_PART = 'invalid_upload_session_part';
export const UPLOAD_SESSION_PART_CONTENT_CONFLICT = 'upload_session_part_content_conflict';
export const UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED =
    'upload_session_chunk_failed_retry_required';

export type UploadSessionPartFileChunkUploadResult = Result<
    UploadSessionFileChunkDTO,
    | typeof UPLOAD_SESSION_NOT_FOUND
    | typeof UPLOAD_SESSION_CANNOT_ACCEPT_PART
    | typeof UPLOAD_SESSION_PART_NOT_FOUND
    | typeof INVALID_UPLOAD_SESSION_PART
    | typeof UPLOAD_SESSION_PART_CONTENT_CONFLICT
    | typeof UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED
>;
