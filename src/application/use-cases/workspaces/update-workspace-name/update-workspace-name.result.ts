import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { WorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import type {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import type { WORKSPACE_NAME_ALREADY_EXISTS } from '../create-workspace/create-workspace.result.ts';

export type UpdateWorkspaceNameResult = Result<
    WorkspaceDTO,
    typeof APPLICATION_NOT_FOUND | typeof WORKSPACE_NOT_FOUND | typeof WORKSPACE_NAME_ALREADY_EXISTS
>;
