import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FILE_NAME_ALREADY_EXISTS } from '../../../responses/files.responses.ts';
import type { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

export const INVALID_WORKSPACE_MOVE_DESTINATION = 'invalid_workspace_move_destination';

export const WORKSPACE_HAS_UPLOAD_SESSIONS = 'workspace_has_upload_sessions';

export type DeleteWorkspaceByIdResult = Result<
    null,
    | typeof WORKSPACE_NOT_FOUND
    | typeof WORKSPACE_HAS_UPLOAD_SESSIONS
    | typeof INVALID_WORKSPACE_MOVE_DESTINATION
    | typeof FILE_NAME_ALREADY_EXISTS
>;
