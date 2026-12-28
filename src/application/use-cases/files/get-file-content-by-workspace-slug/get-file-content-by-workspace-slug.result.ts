import type { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import type { FileContentResult } from '../../../shared/read-file-content.ts';

export const FILE_NAME_AMBIGUOUS = 'file_name_ambiguous';

export type GetFileContentByWorkspaceSlugResult = FileContentResult<
    typeof WORKSPACE_NOT_FOUND | typeof FILE_NAME_AMBIGUOUS
>;
