import { Op, type QueryInterface, QueryTypes } from 'sequelize';

import { RequestLogRecordSchema } from '../../../domain/schemas/auditing/request.schema.ts';
import { DEMO_REQUEST_LOGS } from '../seed-data/request-logs.seed-data.ts';
import { REQUEST_LOGS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        const [timestamp] = await queryInterface.sequelize.query<{ now: Date }>(
            'SELECT CURRENT_TIMESTAMP AS "now"',
            { type: QueryTypes.SELECT, transaction }
        );
        if (!timestamp) throw new Error('Unable to read the database timestamp');
        const records = DEMO_REQUEST_LOGS.map((fixture) => {
            const record = RequestLogRecordSchema.parse({ ...fixture, timestamp: timestamp.now });
            return { ...record, details: JSON.stringify(record.details) };
        });
        await queryInterface.bulkInsert(REQUEST_LOGS_TABLE, records, { transaction });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.bulkDelete(
            REQUEST_LOGS_TABLE,
            { id: { [Op.in]: DEMO_REQUEST_LOGS.map(({ id }) => id) } },
            { transaction }
        );
    });
}
