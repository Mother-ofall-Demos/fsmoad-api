import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

interface GetWorkspaceNameExistsSuccess {
    exists: boolean;
}

export type GetWorkspaceNameExistsResult = Result<
    GetWorkspaceNameExistsSuccess,
    typeof APPLICATION_NOT_FOUND
>;
