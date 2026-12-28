import { DataTypes, type QueryInterface, Sequelize } from 'sequelize';

import { PENDING_OBJECT_DELETIONS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        // The source file and workspace disappear in the same transaction as the queue insert.
        await queryInterface.createTable(
            PENDING_OBJECT_DELETIONS_TABLE,
            {
                fileId: { type: DataTypes.UUID, primaryKey: true },
                objectId: { type: DataTypes.UUID, primaryKey: true },
                availableAt: {
                    type: DataTypes.DATE,
                    allowNull: false,
                    defaultValue: Sequelize.literal('CURRENT_TIMESTAMP'),
                },
            },
            { transaction }
        );
        await queryInterface.addIndex(
            PENDING_OBJECT_DELETIONS_TABLE,
            ['availableAt', 'fileId', 'objectId'],
            {
                transaction,
            }
        );
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.dropTable(PENDING_OBJECT_DELETIONS_TABLE);
}
