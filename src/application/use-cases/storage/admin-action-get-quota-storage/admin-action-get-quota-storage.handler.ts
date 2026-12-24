import type { StorageRepositoryPort } from '../../../../domain/ports/storage-repository.port.ts';
import { toQuotaStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import type { AdminActionGetQuotaStorageCommand } from './admin-action-get-quota-storage.command.ts';
import type { AdminActionGetQuotaStorageResult } from './admin-action-get-quota-storage.result.ts';
import type { AdminActionGetQuotaStorageUseCase } from './admin-action-get-quota-storage.usecase.ts';

export class AdminActionGetQuotaStorageHandler implements AdminActionGetQuotaStorageUseCase {
    private readonly storageRepository: StorageRepositoryPort;

    constructor({ storageRepository }: { storageRepository: StorageRepositoryPort }) {
        this.storageRepository = storageRepository;
    }

    public async execute(
        _command: AdminActionGetQuotaStorageCommand
    ): Promise<AdminActionGetQuotaStorageResult> {
        const quotaBytes = await this.storageRepository.getTotalQuotaBytes();
        return toQuotaStorageDTO(quotaBytes);
    }
}
