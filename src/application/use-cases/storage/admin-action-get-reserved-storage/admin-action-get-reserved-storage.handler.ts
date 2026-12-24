import type { StorageRepositoryPort } from '../../../../domain/ports/storage-repository.port.ts';
import { toReservedStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import type { AdminActionGetReservedStorageCommand } from './admin-action-get-reserved-storage.command.ts';
import type { AdminActionGetReservedStorageResult } from './admin-action-get-reserved-storage.result.ts';
import type { AdminActionGetReservedStorageUseCase } from './admin-action-get-reserved-storage.usecase.ts';

export class AdminActionGetReservedStorageHandler implements AdminActionGetReservedStorageUseCase {
    private readonly storageRepository: StorageRepositoryPort;

    constructor({ storageRepository }: { storageRepository: StorageRepositoryPort }) {
        this.storageRepository = storageRepository;
    }

    public async execute(
        _command: AdminActionGetReservedStorageCommand
    ): Promise<AdminActionGetReservedStorageResult> {
        const reservedBytes = await this.storageRepository.getTotalReservedBytes();
        return toReservedStorageDTO(reservedBytes);
    }
}
