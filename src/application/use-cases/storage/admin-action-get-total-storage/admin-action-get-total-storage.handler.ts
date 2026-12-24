import type { DiskSpacePort } from '../../../../domain/ports/disk-space.port.ts';
import type { StorageRepositoryPort } from '../../../../domain/ports/storage-repository.port.ts';
import { toDiskSpaceDTO, toStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import type { AdminActionGetTotalStorageCommand } from './admin-action-get-total-storage.command.ts';
import type { AdminActionGetTotalStorageResult } from './admin-action-get-total-storage.result.ts';
import type { AdminActionGetTotalStorageUseCase } from './admin-action-get-total-storage.usecase.ts';

export class AdminActionGetTotalStorageHandler implements AdminActionGetTotalStorageUseCase {
    private readonly diskSpaceService: DiskSpacePort;
    private readonly storageRepository: StorageRepositoryPort;

    constructor({
        diskSpaceService,
        storageRepository,
    }: {
        diskSpaceService: DiskSpacePort;
        storageRepository: StorageRepositoryPort;
    }) {
        this.diskSpaceService = diskSpaceService;
        this.storageRepository = storageRepository;
    }

    async execute(
        _command: AdminActionGetTotalStorageCommand
    ): Promise<AdminActionGetTotalStorageResult> {
        const [
            maximumDiskStorage,
            { usedBytes: usedDiskStorage, availableBytes: availableDiskStorage },
            measured,
        ] = await Promise.all([
            this.diskSpaceService.getTotalDiskSpace(),
            this.diskSpaceService.getSpace(),
            this.storageRepository.getTotalBytes(),
        ]);

        return {
            physicalDiskSpace: toDiskSpaceDTO({
                maximum: maximumDiskStorage,
                available: availableDiskStorage,
                used: usedDiskStorage,
            }),
            measuredAnalytics: toStorageDTO({
                totalQuotaBytes: measured.quota,
                usedBytes: measured.used,
                reservedBytes: measured.reserved,
            }),
        };
    }
}
