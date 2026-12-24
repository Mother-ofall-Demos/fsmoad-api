import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileContentDTO } from '../../../dtos/file/content/file-content.dto.ts';
import type { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import type {
    UPLOAD_SESSION_NOT_FOUND,
    UPLOAD_SESSION_PART_NOT_FOUND,
} from '../../../responses/upload-sessions.responses.ts';

export type GetUploadPartContentSuccessResult = FileContentDTO;

export const UPLOAD_SESSION_NOT_COMPLETED = 'upload_session_not_completed';
export const FILE_CHUNK_CONFLICT = 'file_chunk_conflict';

export type GetUploadPartContentResult = Result<
    GetUploadPartContentSuccessResult,
    | typeof UPLOAD_SESSION_NOT_FOUND
    | typeof UPLOAD_SESSION_PART_NOT_FOUND
    | typeof FILE_NOT_FOUND
    | typeof UPLOAD_SESSION_NOT_COMPLETED
    | typeof FILE_CHUNK_CONFLICT
>;
