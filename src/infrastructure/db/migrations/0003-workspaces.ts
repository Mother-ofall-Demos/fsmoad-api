import { DataTypes, type QueryInterface } from 'sequelize';

import { WORKSPACE_CONSTRAINTS, WORKSPACE_INDEXES } from '../constraints/workspace.constraints.ts';
import { APPLICATIONS_TABLE, WORKSPACES_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(
            WORKSPACES_TABLE,
            {
                id: { type: DataTypes.UUID, allowNull: false },
                applicationId: { type: DataTypes.UUID, allowNull: false },
                title: { type: DataTypes.TEXT, allowNull: false },
                description: { type: DataTypes.TEXT, allowNull: false },
                name: { type: DataTypes.TEXT, allowNull: false },
                slug: { type: DataTypes.TEXT, allowNull: false },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                updatedAt: { type: DataTypes.DATE, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addConstraint(WORKSPACES_TABLE, {
            name: WORKSPACE_CONSTRAINTS.PRIMARY_KEY,
            type: 'primary key',
            fields: ['id'],
            transaction,
        });
        await queryInterface.addConstraint(WORKSPACES_TABLE, {
            name: WORKSPACE_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            type: 'foreign key',
            fields: ['applicationId'],
            references: { table: APPLICATIONS_TABLE, field: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'RESTRICT',
            transaction,
        });
        await queryInterface.sequelize.query(
            `ALTER TABLE "${WORKSPACES_TABLE}"
             ADD CONSTRAINT "${WORKSPACE_CONSTRAINTS.TITLE_LENGTH}" CHECK (char_length("title") BETWEEN 1 AND 255),
             ADD CONSTRAINT "${WORKSPACE_CONSTRAINTS.DESCRIPTION_LENGTH}" CHECK (char_length("description") BETWEEN 1 AND 1024),
             ADD CONSTRAINT "${WORKSPACE_CONSTRAINTS.NAME_VALID}" CHECK ("name" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
             ADD CONSTRAINT "${WORKSPACE_CONSTRAINTS.SLUG_VALID}" CHECK ("slug" ~ '^[a-z0-9]+(-[a-z0-9]+)*$')`,
            { transaction }
        );
        await queryInterface.addIndex(WORKSPACES_TABLE, ['applicationId'], {
            name: WORKSPACE_INDEXES.APPLICATION_ID_INDEX,
            transaction,
        });
        await queryInterface.addIndex(WORKSPACES_TABLE, ['applicationId', 'name'], {
            name: WORKSPACE_CONSTRAINTS.NAME_UNIQUE,
            unique: true,
            transaction,
        });
        await queryInterface.addIndex(WORKSPACES_TABLE, ['applicationId', 'slug'], {
            name: WORKSPACE_CONSTRAINTS.SLUG_UNIQUE,
            unique: true,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(WORKSPACES_TABLE, { transaction });
    });
}
