import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FILE_NAME_ALREADY_EXISTS } from '../../../responses/files.responses.ts';
import type { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

export const INVALID_WORKSPACE_MOVE_DESTINATION = 'invalid_workspace_move_destination';

export type DeleteWorkspaceByIdResult = Result<
    null,
    | typeof WORKSPACE_NOT_FOUND
    | typeof INVALID_WORKSPACE_MOVE_DESTINATION
    | typeof FILE_NAME_ALREADY_EXISTS
>;
