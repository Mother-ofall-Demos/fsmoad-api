import type { Cradle } from '@fastify/awilix';
import { QueryTypes } from 'sequelize';

import type { Result } from '../../../src/domain/shared/result.shared.ts';
import { createBarrier } from '../concurrency/barrier.helper.ts';
import { waitForPostgresBlocker } from './wait-for-blocker.helper.ts';

/** Hold the first write uncommitted until PostgreSQL confirms the second writer is waiting. */
export async function runConcurrentWrites(
    dependencies: Cradle,
    first: (scope: Cradle) => Promise<Result<unknown>>,
    second: (scope: Cradle) => Promise<Result<unknown>>
) {
    const { dbTransaction, dbInstance } = dependencies;
    const written = createBarrier();
    const commit = createBarrier();
    let writerPid = 0;
    const writer = dbTransaction.execute(async (scope) => {
        const result = await first(scope);
        if (!result.ok) throw new Error(`First write failed: ${result.reason}`);
        const [backend] = await dbInstance.query<{ pid: number }>(
            'SELECT pg_backend_pid() AS pid',
            { transaction: scope.dbTransactionContext!.transaction, type: QueryTypes.SELECT }
        );
        writerPid = backend!.pid;
        written.release();
        await commit.promise;
        return result;
    });

    await Promise.race([written.promise, writer]);
    const waiter = second(dependencies);
    try {
        await waitForPostgresBlocker(dbInstance, writerPid);
    } finally {
        commit.release();
        await Promise.allSettled([writer, waiter]);
    }
    return Promise.all([writer, waiter]);
}
