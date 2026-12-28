import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { UploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';

export const APPLICATION_NOT_FOUND = 'application_not_found';
export const WORKSPACE_NOT_FOUND = 'workspace_not_found';
export const NOT_MUCH_QUOTA_TO_BE_RESERVED = 'not_much_quota_to_be_reserved';
export const UNSUPPORTED_FILE_TYPE = 'unsupported_file_type';
export const FILE_NAME_ALREADY_EXISTS = 'file_name_already_exists';
export const TOO_MANY_OUTSTANDING_UPLOADS = 'too_many_outstanding_uploads';
export const UPLOAD_CREATION_BUSY = 'upload_creation_busy';

export type CreateUploadSessionResult = Result<
    UploadSessionDTO,
    | typeof APPLICATION_NOT_FOUND
    | typeof WORKSPACE_NOT_FOUND
    | typeof NOT_MUCH_QUOTA_TO_BE_RESERVED
    | typeof UNSUPPORTED_FILE_TYPE
    | typeof FILE_NAME_ALREADY_EXISTS
    | typeof TOO_MANY_OUTSTANDING_UPLOADS
    | typeof UPLOAD_CREATION_BUSY
>;
