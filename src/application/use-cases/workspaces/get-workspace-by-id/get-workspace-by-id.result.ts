import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { WorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';

export type GetWorkspaceByIdResult = Result<
    WorkspaceDTO,
    typeof WORKSPACE_NOT_FOUND | typeof APPLICATION_NOT_FOUND
>;
