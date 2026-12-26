import { setTimeout as delay } from 'node:timers/promises';

import { QueryTypes, type Sequelize } from 'sequelize';

/** Observe actual lock contention before allowing the owning transaction to settle. */
export async function waitForPostgresBlocker(database: Sequelize, blockingPid: number) {
    const deadline = Date.now() + 5000;
    while (Date.now() < deadline) {
        const [row] = await database.query<{ waiting: boolean }>(
            'SELECT EXISTS (SELECT 1 FROM pg_stat_activity WHERE :pid = ANY(pg_blocking_pids(pid))) AS waiting',
            { replacements: { pid: blockingPid }, type: QueryTypes.SELECT }
        );
        if (row?.waiting) return;
        await delay(20);
    }
    throw new Error(`No PostgreSQL operation waited for backend ${blockingPid}`);
}
