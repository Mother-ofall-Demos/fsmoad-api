import {
    type DiskSpace,
    type DiskSpaceDTOData,
    DiskSpaceDTOSchema,
    type QuotaStorageDTOData,
    QuotaStorageDTOSchema,
    type ReservedStorageDTOData,
    ReservedStorageDTOSchema,
    type Storage,
    type StorageDTOData,
    StorageDTOSchema,
    type UsedStorageDTOData,
    UsedStorageDTOSchema,
} from '../../../domain/schemas/storage/storage.schema.ts';

export type StorageDTO = StorageDTOData;
export type DiskSpaceDTO = DiskSpaceDTOData;
export type UsedStorageDTO = UsedStorageDTOData;
export type ReservedStorageDTO = ReservedStorageDTOData;
export type QuotaStorageDTO = QuotaStorageDTOData;

export function toStorageDTO(storage: Omit<Storage, 'sumedUsedBytes'>): StorageDTO {
    return StorageDTOSchema.parse({
        totalQuotaBytes: storage.totalQuotaBytes.toString(),
        usedBytes: storage.usedBytes.toString(),
        reservedBytes: storage.reservedBytes.toString(),
        sumedUsedBytes: (storage.usedBytes + storage.reservedBytes).toString(),
    });
}

export function toDiskSpaceDTO(diskSpace: DiskSpace): DiskSpaceDTO {
    return DiskSpaceDTOSchema.parse({
        maximum: diskSpace.maximum.toString(),
        available: diskSpace.available.toString(),
        used: diskSpace.used.toString(),
    });
}

export function toUsedStorageDTO(usedBytes: bigint): UsedStorageDTO {
    return UsedStorageDTOSchema.parse({ usedBytes: usedBytes.toString() });
}

export function toReservedStorageDTO(reservedBytes: bigint): ReservedStorageDTO {
    return ReservedStorageDTOSchema.parse({ reservedBytes: reservedBytes.toString() });
}

export function toQuotaStorageDTO(quotaBytes: bigint): QuotaStorageDTO {
    return QuotaStorageDTOSchema.parse({ quotaBytes: quotaBytes.toString() });
}
