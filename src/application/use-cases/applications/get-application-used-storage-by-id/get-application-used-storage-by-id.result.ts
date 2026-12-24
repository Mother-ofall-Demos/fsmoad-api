import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { UsedStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type GetApplicationUsedStorageByIdResult = Result<
    UsedStorageDTO,
    typeof APPLICATION_NOT_FOUND
>;
