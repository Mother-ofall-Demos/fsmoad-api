import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

export type DeleteFileByIdResult = Result<null, typeof FILE_NOT_FOUND>;
