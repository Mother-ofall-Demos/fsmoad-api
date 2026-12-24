import { DataTypes, type QueryInterface } from 'sequelize';

import {
    REQUEST_LOG_CONSTRAINTS,
    REQUEST_LOG_INDEXES,
} from '../constraints/request-log.constraints.ts';
import { APPLICATIONS_TABLE, REQUEST_LOGS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(
            REQUEST_LOGS_TABLE,
            {
                id: { type: DataTypes.UUID, allowNull: false },
                requestId: { type: DataTypes.TEXT, allowNull: false },
                method: { type: DataTypes.TEXT, allowNull: false },
                action: { type: DataTypes.TEXT, allowNull: false },
                endpoint: { type: DataTypes.TEXT, allowNull: false },
                details: { type: DataTypes.JSONB, allowNull: false },
                applicationId: { type: DataTypes.UUID, allowNull: true, defaultValue: null },
                timestamp: { type: DataTypes.DATE, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addConstraint(REQUEST_LOGS_TABLE, {
            name: REQUEST_LOG_CONSTRAINTS.PRIMARY_KEY,
            type: 'primary key',
            fields: ['id'],
            transaction,
        });
        await queryInterface.addConstraint(REQUEST_LOGS_TABLE, {
            name: REQUEST_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            type: 'foreign key',
            fields: ['applicationId'],
            references: { table: APPLICATIONS_TABLE, field: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            transaction,
        });
        // Freeze the current validation rules here so future domain changes cannot alter replay.
        await queryInterface.sequelize.query(
            `ALTER TABLE "${REQUEST_LOGS_TABLE}"
             ADD CONSTRAINT "${REQUEST_LOG_CONSTRAINTS.REQUEST_ID_VALID}" CHECK (
                "requestId" ~ '^request-([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$'
             ),
             ADD CONSTRAINT "${REQUEST_LOG_CONSTRAINTS.METHOD_VALID}" CHECK (
                "method" IN ('GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD', 'TRACE', 'QUERY')
             ),
             ADD CONSTRAINT "${REQUEST_LOG_CONSTRAINTS.ACTION_NOT_EMPTY}" CHECK (char_length("action") > 0),
             ADD CONSTRAINT "${REQUEST_LOG_CONSTRAINTS.ENDPOINT_VALID}" CHECK (
                "endpoint" ~ '^(/[^[:space:]]*|[*])$'
             ),
             ADD CONSTRAINT "${REQUEST_LOG_CONSTRAINTS.DETAILS_VALID}" CHECK (
                jsonb_typeof("details") = 'object'
                AND "details" ?& ARRAY['actualEndpoint', 'pathParams', 'queryParams', 'body']
                AND jsonb_typeof("details"->'actualEndpoint') = 'string'
                AND "details"->>'actualEndpoint' ~ '^(/[^[:space:]]*|[*])$'
             )`,
            { transaction }
        );
        await queryInterface.addIndex(REQUEST_LOGS_TABLE, {
            fields: ['applicationId', { name: 'timestamp', order: 'DESC' }, 'id'],
            name: REQUEST_LOG_INDEXES.APPLICATION_TIMESTAMP_INDEX,
            transaction,
        });
        await queryInterface.addIndex(REQUEST_LOGS_TABLE, {
            fields: [{ name: 'timestamp', order: 'DESC' }, 'id'],
            name: REQUEST_LOG_INDEXES.TIMESTAMP_INDEX,
            transaction,
        });
        await queryInterface.addIndex(REQUEST_LOGS_TABLE, {
            fields: ['requestId', { name: 'timestamp', order: 'DESC' }, 'id'],
            name: REQUEST_LOG_INDEXES.REQUEST_ID_INDEX,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(REQUEST_LOGS_TABLE, { transaction });
    });
}
