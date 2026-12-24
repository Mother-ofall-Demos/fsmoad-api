import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { ReservedStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type GetApplicationReservedStorageByIdResult = Result<
    ReservedStorageDTO,
    typeof APPLICATION_NOT_FOUND
>;
