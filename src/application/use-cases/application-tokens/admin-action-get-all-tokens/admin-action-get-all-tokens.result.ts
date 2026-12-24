import type { PaginatedResult } from '../../../../domain/schemas/pagination.schema.ts';
import type { ApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';

export type AdminActionGetAllTokensResult = PaginatedResult<ApplicationTokenDTO>;
