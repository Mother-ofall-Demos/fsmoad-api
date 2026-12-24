import type { DiskSpaceDTO, StorageDTO } from '../../../dtos/storage/storage.dto.ts';

export interface AdminActionGetTotalStorageSuccessResult {
    physicalDiskSpace: DiskSpaceDTO;
    measuredAnalytics: StorageDTO;
}

export type AdminActionGetTotalStorageResult = AdminActionGetTotalStorageSuccessResult;
