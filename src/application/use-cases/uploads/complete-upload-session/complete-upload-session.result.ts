import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';
import type { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';

export const UPLOAD_PARTS_INCOMPLETE = 'upload_parts_incomplete';
export const UPLOAD_CANNOT_BE_COMPLETED = 'upload_cannot_be_completed';

export type CompleteUploadSessionError =
    | typeof UPLOAD_SESSION_NOT_FOUND
    | typeof UPLOAD_PARTS_INCOMPLETE
    | typeof UPLOAD_CANNOT_BE_COMPLETED;

export type CompleteUploadSessionResult = Result<FileDTO, CompleteUploadSessionError>;
