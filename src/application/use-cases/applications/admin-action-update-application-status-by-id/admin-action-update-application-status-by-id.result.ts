import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationDTO } from '../../../dtos/application/application.dto.ts';
import type { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type AdminActionUpdateApplicationStatusByIdResult = Result<
    ApplicationDTO,
    typeof APPLICATION_NOT_FOUND
>;
