import type { PaginatedResult } from '../../../../domain/schemas/pagination.schema.ts';
import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import type {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

export type AdminActionGetAllTokensForApplicationByIdResult = Result<
    PaginatedResult<ApplicationTokenDTO>,
    typeof APPLICATION_NOT_FOUND | typeof APPLICATION_SUSPENDED
>;
