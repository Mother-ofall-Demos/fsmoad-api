import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ApplicationDTO } from '../../../dtos/application/application.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type AdminActionGetApplicationByIdResult = Result<
    ApplicationDTO,
    typeof APPLICATION_NOT_FOUND
>;
