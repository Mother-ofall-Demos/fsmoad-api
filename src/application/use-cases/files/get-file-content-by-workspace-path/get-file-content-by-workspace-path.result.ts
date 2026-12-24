import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileContentDTO } from '../../../dtos/file/content/file-content.dto.ts';
import type {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../../../responses/files.responses.ts';
import type { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

export type GetFileContentByWorkspacePathResult = Result<
    FileContentDTO,
    | typeof FILE_CONTENT_BYTE_RANGE_REQUIRED
    | typeof WORKSPACE_NOT_FOUND
    | typeof FILE_NOT_FOUND
    | typeof INSUFFICIENT_FILE_BYTES
    | typeof FILE_CONTENT_BYTE_RANGE_INVALID
>;
