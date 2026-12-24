import type { PaginatedResult } from '../../../../domain/schemas/pagination.schema.ts';
import type { ApplicationDTO } from '../../../dtos/application/application.dto.ts';

export type AdminActionGetAllApplicationsResult = PaginatedResult<ApplicationDTO>;
