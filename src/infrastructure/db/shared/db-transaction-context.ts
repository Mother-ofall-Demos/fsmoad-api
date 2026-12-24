import type { Transaction } from 'sequelize';

/**
 * Infrastructure state shared by all DI scopes participating in one transaction.
 * Independent outer calls receive separate contexts; nested calls reuse this object.
 */
export interface DbTransactionContext {
    /** The same Sequelize transaction is passed to every participating repository query. */
    readonly transaction: Transaction;
    /** Cleared when the outer callback and scope cleanup finish, before commit or rollback. */
    active: boolean;
    /** Set only after the transaction has acquired the shared storage-capacity advisory lock. */
    storageLockAcquired?: boolean;
    /**
     * The first nested failure makes the transaction rollback-only. The wrapper also
     * records exceptions whose thrown value is undefined, null, or another non-Error value.
     */
    rollbackCause?: { error: unknown };
}
