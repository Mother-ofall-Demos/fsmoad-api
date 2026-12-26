import type { DbTransactionPort } from '../../../src/domain/ports/db-transaction.port.ts';

export function createMockDbTransaction<TDependencies>(
    dependencies: TDependencies,
    events: string[]
): DbTransactionPort<TDependencies> {
    return {
        async execute(operation) {
            events.push('begin');
            try {
                const result = await operation(dependencies);
                events.push(result.ok ? 'commit' : 'rollback');
                return result;
            } catch (error) {
                events.push('rollback');
                throw error;
            }
        },
    };
}
