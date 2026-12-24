import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationDTO } from '../../../dtos/application/application.dto.ts';
import type { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../responses/applications.responses.ts';

export type AdminActionCreateApplicationResult = Result<
    ApplicationDTO,
    typeof REQUESTED_QUOTA_EXCEEDED_AVAILABLE
>;
