import { QueryTypes, type Sequelize } from 'sequelize';

import { REQUEST_LOGS_TABLE, RESPONSE_LOGS_TABLE } from '../../tables.ts';

const BATCH_SIZE = 1000;

/** Use the timestamp indexes and release row locks between batches. */
export async function pruneAuditLogs(db: Sequelize, cutoff: Date, apply: boolean) {
    const counts = { requestLogs: 0, responseLogs: 0 };
    for (const [field, table] of [
        ['requestLogs', REQUEST_LOGS_TABLE],
        ['responseLogs', RESPONSE_LOGS_TABLE],
    ] as const) {
        const sql = apply
            ? `WITH expired AS (
                   SELECT id FROM "${table}" WHERE "timestamp" < :cutoff
                   ORDER BY "timestamp", id LIMIT :limit FOR UPDATE SKIP LOCKED
               ), removed AS (
                   DELETE FROM "${table}" WHERE id IN (SELECT id FROM expired) RETURNING id
               )
               SELECT COUNT(*)::text AS count FROM removed`
            : `SELECT COUNT(*)::text AS count FROM "${table}" WHERE "timestamp" < :cutoff`;
        let count: number;
        do {
            const [row] = await db.query<{ count: string }>(sql, {
                type: QueryTypes.SELECT,
                replacements: { cutoff, limit: BATCH_SIZE },
                logging: false,
            });
            count = Number(row!.count);
            counts[field] += count;
        } while (apply && count === BATCH_SIZE);
    }
    return counts;
}
