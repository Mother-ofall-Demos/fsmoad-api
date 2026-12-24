import type { Result } from '../shared/result.shared.ts';

/**
 * Keep request-body streaming outside the callback. Upload completion can hold row locks
 * during local storage operations to serialize publication and recovery. A capacity probe may run under the
 * storage lock. Forced workspace deletion uses idempotent object removal while metadata is
 * locked so it can retry removal if metadata finalization fails.
 */
export interface DbTransactionPort<TDependencies> {
    /**
     * The outer call commits success and rolls back a failure Result or exception.
     * Use only callback dependencies and await every operation. Nested calls through
     * the callback's runner join the same transaction; any nested failure prevents commit.
     */
    execute<TResult extends Result<unknown, string>>(
        operation: (dependencies: TDependencies) => Promise<TResult>
    ): Promise<TResult>;
}
