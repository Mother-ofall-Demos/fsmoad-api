import type { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import type { FileContentResult } from '../../../shared/read-file-content.ts';

export type GetFileContentByWorkspacePathResult = FileContentResult<typeof WORKSPACE_NOT_FOUND>;
