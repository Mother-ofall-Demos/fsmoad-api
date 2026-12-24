import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { QuotaStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type GetApplicationQuotaStorageByIdResult = Result<
    QuotaStorageDTO,
    typeof APPLICATION_NOT_FOUND
>;
