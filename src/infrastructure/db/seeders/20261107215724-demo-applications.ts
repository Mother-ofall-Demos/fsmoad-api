import { Op, type QueryInterface, QueryTypes } from 'sequelize';

import {
    APPLICATION_DEFAULT_QUOTA_BYTES,
    APPLICATION_DEFAULT_RESERVED_BYTES,
    APPLICATION_DEFAULT_USED_BYTES,
} from '../../../domain/constants/application.constants.ts';
import { ApplicationSchema } from '../../../domain/schemas/application/application.schema.ts';
import { DEMO_APPLICATIONS } from '../seed-data/applications.seed-data.ts';
import { APPLICATIONS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        const [timestamp] = await queryInterface.sequelize.query<{ now: Date }>(
            'SELECT CURRENT_TIMESTAMP AS "now"',
            { type: QueryTypes.SELECT, transaction }
        );
        if (!timestamp) throw new Error('Unable to read the database timestamp');
        const records = DEMO_APPLICATIONS.map((fixture) => {
            const application = ApplicationSchema.parse({
                ...fixture,
                quotaBytes: APPLICATION_DEFAULT_QUOTA_BYTES,
                usedBytes: APPLICATION_DEFAULT_USED_BYTES,
                reservedBytes: APPLICATION_DEFAULT_RESERVED_BYTES,
                createdAt: timestamp.now,
                updatedAt: timestamp.now,
            });
            return {
                ...application,
                quotaBytes: application.quotaBytes.toString(),
                usedBytes: application.usedBytes.toString(),
                reservedBytes: application.reservedBytes.toString(),
            };
        });
        await queryInterface.bulkInsert(APPLICATIONS_TABLE, records, { transaction });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.bulkDelete(
            APPLICATIONS_TABLE,
            { id: { [Op.in]: DEMO_APPLICATIONS.map(({ id }) => id) } },
            { transaction }
        );
    });
}
