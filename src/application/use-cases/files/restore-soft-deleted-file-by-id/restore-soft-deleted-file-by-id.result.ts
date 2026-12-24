import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';
import type { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

export const NOTHING_TO_RESTORE = 'nothing_to_restore';

export type RestoreSoftDeletedFileByIdResult = Result<
    FileDTO | typeof NOTHING_TO_RESTORE,
    typeof FILE_NOT_FOUND
>;
