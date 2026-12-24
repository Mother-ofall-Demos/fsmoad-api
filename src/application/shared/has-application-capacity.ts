import type { Application } from '../../domain/entities/application/application.entity.ts';

export function hasApplicationCapacity(application: Application, sizeBytes: bigint): boolean {
    return (
        application.usedBytes.value + application.reservedBytes.value + sizeBytes <=
        application.quotaBytes.value
    );
}
