import { QueryTypes, type Sequelize } from 'sequelize';

import type { StorageLockPort } from '../../../domain/ports/storage-lock.port.ts';
import type { DbTransactionContext } from '../shared/db-transaction-context.ts';

// One stable database-wide key for capacity decisions, shared by creation, quota changes and uploads.
// The namespace spells FAPI; use a separate key for any future process-lifetime writer guard.
const STORAGE_LOCK_NAMESPACE = 0x46_41_50_49;
const STORAGE_LOCK_KEY = 1;

/** PostgreSQL holds this lock until the owning transaction actually commits or rolls back. */
export class SequelizeStorageLockService implements StorageLockPort {
    private readonly dbInstance: Sequelize;
    private readonly dbTransactionContext?: DbTransactionContext | null;

    constructor({
        dbInstance,
        dbTransactionContext,
    }: {
        dbInstance: Sequelize;
        dbTransactionContext?: DbTransactionContext | null;
    }) {
        this.dbInstance = dbInstance;
        this.dbTransactionContext = dbTransactionContext;
    }

    public async acquire(): Promise<void> {
        const context = this.dbTransactionContext;
        if (!context?.active) {
            throw new Error('Storage locking requires an active database transaction');
        }

        // Nested operations share the outer transaction and its already-acquired lock.
        if (context.storageLockAcquired) return;

        await this.dbInstance.query('SELECT pg_advisory_xact_lock(:namespace, :key)', {
            replacements: { namespace: STORAGE_LOCK_NAMESPACE, key: STORAGE_LOCK_KEY },
            transaction: context.transaction,
            type: QueryTypes.SELECT,
        });

        // Mark ownership only after PostgreSQL grants the lock. Never release it in a service disposer:
        // DI scopes are disposed before commit, which would let another creator observe stale totals.
        context.storageLockAcquired = true;
    }
}
