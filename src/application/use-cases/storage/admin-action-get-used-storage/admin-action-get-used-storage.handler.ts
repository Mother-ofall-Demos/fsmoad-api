import type { StorageRepositoryPort } from '../../../../domain/ports/storage-repository.port.ts';
import { toUsedStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import type { AdminActionGetUsedStorageCommand } from './admin-action-get-used-storage.command.ts';
import type { AdminActionGetUsedStorageResult } from './admin-action-get-used-storage.result.ts';
import type { AdminActionGetUsedStorageUseCase } from './admin-action-get-used-storage.usecase.ts';

export class AdminActionGetUsedStorageHandler implements AdminActionGetUsedStorageUseCase {
    private readonly storageRepository: StorageRepositoryPort;

    constructor({ storageRepository }: { storageRepository: StorageRepositoryPort }) {
        this.storageRepository = storageRepository;
    }

    public async execute(
        _command: AdminActionGetUsedStorageCommand
    ): Promise<AdminActionGetUsedStorageResult> {
        const usedBytes = await this.storageRepository.getTotalUsedQuotaBytes();
        return toUsedStorageDTO(usedBytes);
    }
}
