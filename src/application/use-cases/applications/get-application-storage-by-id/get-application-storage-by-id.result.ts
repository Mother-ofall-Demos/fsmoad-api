import type { Result } from '../../../../domain/shared/result.shared.ts';
import type { StorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

export type GetApplicationStorageByIdResult = Result<StorageDTO, typeof APPLICATION_NOT_FOUND>;
