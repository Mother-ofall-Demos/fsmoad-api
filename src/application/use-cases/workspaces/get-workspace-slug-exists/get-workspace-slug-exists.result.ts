import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';

interface GetWorkspaceSlugExistsSuccess {
    exists: boolean;
}

export type GetWorkspaceSlugExistsResult = Result<
    GetWorkspaceSlugExistsSuccess,
    typeof APPLICATION_NOT_FOUND
>;
