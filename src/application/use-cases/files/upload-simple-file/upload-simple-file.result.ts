import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';
import type { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../responses/applications.responses.ts';
import type { FILE_NAME_ALREADY_EXISTS } from '../../../responses/files.responses.ts';
import type {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';

export const UNSUPPORTED_FILE_TYPE = 'unsupported_file_type';

export type UploadSimpleFileResult = Result<
    FileDTO,
    | typeof APPLICATION_NOT_FOUND
    | typeof WORKSPACE_NOT_FOUND
    | typeof REQUESTED_QUOTA_EXCEEDED_AVAILABLE
    | typeof FILE_NAME_ALREADY_EXISTS
    | typeof UNSUPPORTED_FILE_TYPE
>;
