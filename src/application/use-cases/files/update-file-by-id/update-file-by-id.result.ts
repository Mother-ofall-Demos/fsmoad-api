import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';
import type {
    FILE_NAME_ALREADY_EXISTS,
    FILE_NOT_FOUND,
} from '../../../responses/files.responses.ts';

export type UpdateFileByIdResult = Result<
    FileDTO,
    typeof FILE_NOT_FOUND | typeof FILE_NAME_ALREADY_EXISTS
>;
