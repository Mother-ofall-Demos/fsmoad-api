import { DataTypes, type QueryInterface } from 'sequelize';

import {
    APPLICATION_TOKEN_CONSTRAINTS,
    APPLICATION_TOKEN_INDEXES,
} from '../constraints/application-token.constraints.ts';
import { APPLICATION_TOKENS_TABLE, APPLICATIONS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(
            APPLICATION_TOKENS_TABLE,
            {
                id: { type: DataTypes.UUID, allowNull: false },
                applicationId: { type: DataTypes.UUID, allowNull: false },
                name: { type: DataTypes.TEXT, allowNull: false },
                keyPrefix: { type: DataTypes.STRING(16), allowNull: false },
                keyHash: { type: DataTypes.BLOB, allowNull: false },
                expiresAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
                revokedAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
                lastUsedAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
                createdAt: { type: DataTypes.DATE, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addConstraint(APPLICATION_TOKENS_TABLE, {
            name: APPLICATION_TOKEN_CONSTRAINTS.PRIMARY_KEY,
            type: 'primary key',
            fields: ['id'],
            transaction,
        });
        await queryInterface.addConstraint(APPLICATION_TOKENS_TABLE, {
            name: APPLICATION_TOKEN_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            type: 'foreign key',
            fields: ['applicationId'],
            references: { table: APPLICATIONS_TABLE, field: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'RESTRICT',
            transaction,
        });
        // Freeze credential dimensions in this migration so later configuration changes cannot alter replay.
        await queryInterface.sequelize.query(
            `ALTER TABLE "${APPLICATION_TOKENS_TABLE}"
             ADD CONSTRAINT "${APPLICATION_TOKEN_CONSTRAINTS.NAME_NOT_EMPTY}" CHECK (char_length("name") > 0),
             ADD CONSTRAINT "${APPLICATION_TOKEN_CONSTRAINTS.KEY_PREFIX_VALID}" CHECK ("keyPrefix" ~ '^[0-9a-f]{16}$'),
             ADD CONSTRAINT "${APPLICATION_TOKEN_CONSTRAINTS.KEY_HASH_LENGTH}" CHECK (octet_length("keyHash") = 32)`,
            { transaction }
        );
        await queryInterface.addIndex(APPLICATION_TOKENS_TABLE, ['keyPrefix'], {
            name: APPLICATION_TOKEN_CONSTRAINTS.KEY_PREFIX_UNIQUE,
            unique: true,
            transaction,
        });
        await queryInterface.addIndex(APPLICATION_TOKENS_TABLE, ['applicationId'], {
            name: APPLICATION_TOKEN_INDEXES.APPLICATION_ID_INDEX,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(APPLICATION_TOKENS_TABLE, { transaction });
    });
}
