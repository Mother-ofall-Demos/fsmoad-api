import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileContentDTO } from '../../../dtos/file/content/file-content.dto.ts';
import type {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../../../responses/files.responses.ts';

export type GetFileByIdContentSuccessResult = FileContentDTO;

export type GetFileByIdContentResult = Result<
    GetFileByIdContentSuccessResult,
    | typeof FILE_CONTENT_BYTE_RANGE_REQUIRED
    | typeof FILE_NOT_FOUND
    | typeof INSUFFICIENT_FILE_BYTES
    | typeof FILE_CONTENT_BYTE_RANGE_INVALID
>;
