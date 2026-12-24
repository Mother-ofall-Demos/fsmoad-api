import type { PaginatedResult } from '../../../../domain/schemas/pagination.schema.ts';
import type { UploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';

export type GetAllApplicationUploadsResult = PaginatedResult<UploadSessionDTO>;
