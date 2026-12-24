import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { WorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import type { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

export const WORKSPACE_NAME_ALREADY_EXISTS = 'workspace_name_already_exists';
export const WORKSPACE_SLUG_ALREADY_EXISTS = 'workspace_slug_already_exists';
export const WORKSPACE_GENERATED_VALUE_INVALID = 'workspace_generated_value_invalid';

export type CreateWorkspaceResult = Result<
    WorkspaceDTO,
    | typeof APPLICATION_NOT_FOUND
    | typeof WORKSPACE_NAME_ALREADY_EXISTS
    | typeof WORKSPACE_SLUG_ALREADY_EXISTS
    | typeof WORKSPACE_GENERATED_VALUE_INVALID
>;
