import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileContentHeadersDTO } from '../../../dtos/file/content/file-content-headers.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

export type GetFileByIdContentHeadersResult = Result<FileContentHeadersDTO, typeof FILE_NOT_FOUND>;
