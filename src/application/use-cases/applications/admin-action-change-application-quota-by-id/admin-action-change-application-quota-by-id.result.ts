import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationDTO } from '../../../dtos/application/application.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    REQUESTED_QUOTA_EXCEEDED_AVAILABLE,
} from '../../../responses/applications.responses.ts';

export const REQUESTED_QUOTA_LESS_THAN_USED_AND_RESERVED =
    'requested_quota_less_than_used_and_reserved';

export type AdminActionChangeApplicationQuotaByIdResult = Result<
    ApplicationDTO,
    | typeof REQUESTED_QUOTA_EXCEEDED_AVAILABLE
    | typeof APPLICATION_NOT_FOUND
    | typeof REQUESTED_QUOTA_LESS_THAN_USED_AND_RESERVED
>;
