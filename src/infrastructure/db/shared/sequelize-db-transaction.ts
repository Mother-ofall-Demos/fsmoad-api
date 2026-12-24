import { type Sequelize, Transaction } from 'sequelize';

import type { DbTransactionPort } from '../../../domain/ports/db-transaction.port.ts';
import type { Result } from '../../../domain/shared/result.shared.ts';
import type { DbTransactionContext } from './db-transaction-context.ts';

/** A callback's DI scope and the cleanup needed before its transaction can settle. */
interface DbTransactionScope<TRepositories> {
    /** Lazily resolved repository ports, inheriting the caller's DI registrations. */
    repositories: TRepositories;
    /** Releases scoped dependencies on both successful and failed callback execution. */
    dispose(): Promise<void>;
}

/**
 * Implements the application transaction boundary with Sequelize managed transactions.
 * Repository construction stays in the injected scope factory so this adapter can be
 * reused by any module and respects the calling scope's repository overrides.
 */
export class SequelizeDbTransaction<TRepositories> implements DbTransactionPort<TRepositories> {
    private readonly dbInstance: Sequelize;
    private readonly dbTransactionContext?: DbTransactionContext | null;
    private readonly createDbTransactionScope: (
        context: DbTransactionContext
    ) => DbTransactionScope<TRepositories>;

    /**
     * A missing context creates an outer transaction. An inherited context joins an
     * existing transaction; the scope factory binds repositories to that same context.
     */
    constructor({
        dbInstance,
        dbTransactionContext,
        createDbTransactionScope,
    }: {
        dbInstance: Sequelize;
        dbTransactionContext?: DbTransactionContext | null;
        createDbTransactionScope: (
            context: DbTransactionContext
        ) => DbTransactionScope<TRepositories>;
    }) {
        this.dbInstance = dbInstance;
        this.dbTransactionContext = dbTransactionContext;
        this.createDbTransactionScope = createDbTransactionScope;
    }

    /** Starts a managed transaction or delegates to the transaction inherited through DI. */
    public async execute<TResult extends Result<unknown, string>>(
        operation: (repositories: TRepositories) => Promise<TResult>
    ): Promise<TResult> {
        if (this.dbTransactionContext) {
            // Only services resolved from a transaction's scope inherit its context.
            return this.executeNested(this.dbTransactionContext, operation);
        }

        // A unique marker distinguishes a returned failure from an unexpected exception.
        // Its Result is restored only after Sequelize has performed the rollback.
        const rollback = new Error('The database operation returned a failure result');
        let failedResult: TResult | undefined;

        try {
            // Sequelize owns commit and rollback; repository methods never finalize the transaction.
            // A waiter must see the previous lock owner's committed insert on its next SELECT.
            // Pin READ COMMITTED even when the server's default isolation level is configured otherwise.
            return await this.dbInstance.transaction(
                {
                    isolationLevel: Transaction.ISOLATION_LEVELS.READ_COMMITTED,
                },
                async (transaction) => {
                    const context: DbTransactionContext = { transaction, active: true };

                    try {
                        const result = await this.executeInScope(context, operation);

                        if (!result.ok) {
                            // Managed transactions require an exception to roll back returned failures.
                            failedResult = result;
                            throw rollback;
                        }

                        if (context.rollbackCause) {
                            // A successful outer Result cannot override an ignored nested failure.
                            throw context.rollbackCause.error;
                        }

                        // Resolving this callback asks Sequelize to commit before execute resolves.
                        return result;
                    } finally {
                        // Reject reuse of an escaped scoped service once its callback lifetime ends.
                        context.active = false;
                    }
                }
            );
        } catch (error) {
            if (error === rollback && failedResult) {
                // Expected application failures remain Results rather than escaping as exceptions.
                return failedResult;
            }

            // Preserve database, callback, cleanup, and commit errors for the caller.
            throw error;
        }
    }

    /**
     * Joins an existing transaction without opening a new transaction or savepoint.
     * Nested calls never commit or roll back independently: they preserve the first
     * failure on the shared context for the outermost call to handle.
     */
    private async executeNested<TResult extends Result<unknown, string>>(
        context: DbTransactionContext,
        operation: (repositories: TRepositories) => Promise<TResult>
    ): Promise<TResult> {
        if (!context.active) {
            throw new Error('The database transaction has already finished');
        }

        if (context.rollbackCause) {
            // Once a nested operation fails, additional nested work must not proceed.
            throw context.rollbackCause.error;
        }

        try {
            const result = await this.executeInScope(context, operation);
            if (!result.ok) {
                // Returning the failure lets callers propagate an appropriately typed Result.
                // Recording it also prevents a caller from ignoring it and committing success.
                context.rollbackCause ??= {
                    error: new Error('A nested database operation returned a failure result'),
                };
            }

            return result;
        } catch (error) {
            // Keep the transaction rollback-only even if an outer callback catches this error.
            context.rollbackCause ??= { error };
            throw error;
        }
    }

    /**
     * Creates a fresh DI scope for the callback while retaining the shared transaction.
     * Awaiting both the operation and disposal keeps their failures inside the boundary.
     */
    private async executeInScope<TResult extends Result<unknown, string>>(
        context: DbTransactionContext,
        operation: (repositories: TRepositories) => Promise<TResult>
    ): Promise<TResult> {
        const scope = this.createDbTransactionScope(context);

        try {
            return await operation(scope.repositories);
        } finally {
            // Cleanup also runs after exceptions; a cleanup failure prevents an outer commit.
            await scope.dispose();
        }
    }
}
