import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

export type GetFileByIdResult = Result<FileDTO, typeof FILE_NOT_FOUND>;
