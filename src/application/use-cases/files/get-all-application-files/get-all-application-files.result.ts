import type { PaginatedResult } from '../../../../domain/schemas/pagination.schema.ts';
import type { FileDTO } from '../../../dtos/file/file.dto.ts';

export type GetAllApplicationFilesResult = PaginatedResult<FileDTO>;
