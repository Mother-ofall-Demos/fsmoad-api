import { Op, type QueryInterface, QueryTypes } from 'sequelize';

import { ResponseLogRecordSchema } from '../../../domain/schemas/auditing/response.schema.ts';
import { DEMO_RESPONSE_LOGS } from '../seed-data/response-logs.seed-data.ts';
import { RESPONSE_LOGS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        const [timestamp] = await queryInterface.sequelize.query<{ now: Date }>(
            'SELECT CURRENT_TIMESTAMP AS "now"',
            { type: QueryTypes.SELECT, transaction }
        );
        if (!timestamp) throw new Error('Unable to read the database timestamp');
        const records = DEMO_RESPONSE_LOGS.map((fixture) =>
            ResponseLogRecordSchema.parse({ ...fixture, timestamp: timestamp.now })
        );
        await queryInterface.bulkInsert(RESPONSE_LOGS_TABLE, records, { transaction });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.bulkDelete(
            RESPONSE_LOGS_TABLE,
            { id: { [Op.in]: DEMO_RESPONSE_LOGS.map(({ id }) => id) } },
            { transaction }
        );
    });
}
