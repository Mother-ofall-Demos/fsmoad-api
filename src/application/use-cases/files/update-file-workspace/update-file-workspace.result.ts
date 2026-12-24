import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';
import type {
    FILE_NAME_ALREADY_EXISTS,
    FILE_NOT_FOUND,
} from '../../../responses/files.responses.ts';
import type { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

export const NOTHING_TO_UPDATE = 'nothing_to_update';

export type UpdateFileWorkspaceResult = Result<
    FileDTO | typeof NOTHING_TO_UPDATE,
    typeof FILE_NOT_FOUND | typeof WORKSPACE_NOT_FOUND | typeof FILE_NAME_ALREADY_EXISTS
>;
