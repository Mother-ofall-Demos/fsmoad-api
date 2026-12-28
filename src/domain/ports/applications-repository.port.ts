import type { Application } from '../entities/application/application.entity.ts';
import type { PaginatedResult, PaginationInput } from '../schemas/pagination.schema.ts';
import type { Status } from '../value-objects/application/status.vo.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

export interface ApplicationFilters {
    status?: Status;
}

/** Management persistence: application IDs identify tenants; callers establish operator authority. */
export interface ApplicationsRepositoryPort extends Omit<
    PagePaginationRepositoryPort<Application>,
    'update'
> {
    /**
     * Total assigned quota across every status, including retained/deleted applications.
     * Existing usage + upload reservations remain charged when a quota was lowered below them.
     * Requires the current transaction to hold the shared storage lock.
     */
    getAllocatedQuotaBytes(): Promise<bigint>;
    getAll(
        pagination?: PaginationInput,
        filters?: ApplicationFilters
    ): Promise<PaginatedResult<Application>>;
    /** Locks the tenant row inside the caller's existing transaction. */
    findByIdForUpdate(id: Application['id']): Promise<Application | null>;
    /** Stores a new usage total while the caller holds the application's row lock. */
    updateUsedBytes(id: Application['id'], usedBytes: Application['usedBytes']): Promise<void>;
    /** Stores a new reservation total while the caller holds the application's row lock. */
    updateReservedBytes(
        id: Application['id'],
        reservedBytes: Application['reservedBytes']
    ): Promise<void>;
    /** Each write returns the stored row and changes only its own field and updatedAt. */
    updateName(application: Application): Promise<Application>;
    updateStatus(application: Application): Promise<Application>;
    /** Requires the storage lock followed by the application row lock. */
    updateQuota(application: Application): Promise<Application>;
    /** Marks the application deleted while preserving its row and accounting. */
    delete(id: Application['id']): Promise<void>;
}
