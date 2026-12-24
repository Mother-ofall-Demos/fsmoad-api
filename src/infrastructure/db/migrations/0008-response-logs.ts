import { DataTypes, type QueryInterface } from 'sequelize';

import { FILE_CONSTRAINTS } from '../constraints/file.constraints.ts';
import {
    RESPONSE_LOG_CONSTRAINTS,
    RESPONSE_LOG_INDEXES,
} from '../constraints/response-log.constraints.ts';
import {
    APPLICATIONS_TABLE,
    FILES_TABLE,
    RESPONSE_LOGS_TABLE,
    WORKSPACES_TABLE,
} from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.addConstraint(FILES_TABLE, {
            name: FILE_CONSTRAINTS.ID_APPLICATION_ID_UNIQUE,
            type: 'unique',
            fields: ['id', 'applicationId'],
            transaction,
        });
        await queryInterface.createTable(
            RESPONSE_LOGS_TABLE,
            {
                id: { type: DataTypes.UUID, allowNull: false },
                requestId: { type: DataTypes.TEXT, allowNull: false },
                applicationId: { type: DataTypes.UUID, allowNull: true, defaultValue: null },
                workspaceId: { type: DataTypes.UUID, allowNull: true, defaultValue: null },
                fileId: { type: DataTypes.UUID, allowNull: true, defaultValue: null },
                method: { type: DataTypes.TEXT, allowNull: false },
                endpoint: { type: DataTypes.TEXT, allowNull: false },
                level: { type: DataTypes.TEXT, allowNull: false },
                statusCode: { type: DataTypes.DOUBLE, allowNull: false },
                responseTime: { type: DataTypes.DOUBLE, allowNull: false },
                contentLength: { type: DataTypes.DECIMAL, allowNull: false },
                contentType: { type: DataTypes.TEXT, allowNull: false },
                message: { type: DataTypes.TEXT, allowNull: false },
                timestamp: { type: DataTypes.DATE, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addConstraint(RESPONSE_LOGS_TABLE, {
            name: RESPONSE_LOG_CONSTRAINTS.PRIMARY_KEY,
            type: 'primary key',
            fields: ['id'],
            transaction,
        });
        await queryInterface.addConstraint(RESPONSE_LOGS_TABLE, {
            name: RESPONSE_LOG_CONSTRAINTS.APPLICATION_ID_FOREIGN_KEY,
            type: 'foreign key',
            fields: ['applicationId'],
            references: { table: APPLICATIONS_TABLE, field: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            transaction,
        });
        await queryInterface.addConstraint(RESPONSE_LOGS_TABLE, {
            name: RESPONSE_LOG_CONSTRAINTS.WORKSPACE_ID_FOREIGN_KEY,
            type: 'foreign key',
            fields: ['workspaceId'],
            references: { table: WORKSPACES_TABLE, field: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            transaction,
        });
        await queryInterface.addConstraint(RESPONSE_LOGS_TABLE, {
            name: RESPONSE_LOG_CONSTRAINTS.FILE_ID_FOREIGN_KEY,
            type: 'foreign key',
            fields: ['fileId'],
            references: { table: FILES_TABLE, field: 'id' },
            onUpdate: 'CASCADE',
            onDelete: 'SET NULL',
            transaction,
        });
        // Column-specific SET NULL preserves the remaining audit references when a parent is deleted.
        // Freeze validation rules here so replay does not depend on later domain changes.
        await queryInterface.sequelize.query(
            `ALTER TABLE "${RESPONSE_LOGS_TABLE}"
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.WORKSPACE_APPLICATION_FOREIGN_KEY}"
                FOREIGN KEY ("workspaceId", "applicationId") REFERENCES "${WORKSPACES_TABLE}" ("id", "applicationId") ON UPDATE CASCADE ON DELETE SET NULL ("workspaceId"),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.FILE_APPLICATION_FOREIGN_KEY}"
                FOREIGN KEY ("fileId", "applicationId") REFERENCES "${FILES_TABLE}" ("id", "applicationId") ON UPDATE CASCADE ON DELETE SET NULL ("fileId"),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.REQUEST_ID_VALID}" CHECK (
                "requestId" ~ '^request-([0-9a-fA-F]{8}-[0-9a-fA-F]{4}-[1-8][0-9a-fA-F]{3}-[89abAB][0-9a-fA-F]{3}-[0-9a-fA-F]{12}|00000000-0000-0000-0000-000000000000|ffffffff-ffff-ffff-ffff-ffffffffffff)$'
             ),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.METHOD_VALID}" CHECK ("method" IN ('GET', 'POST', 'PUT', 'DELETE', 'PATCH', 'OPTIONS', 'HEAD', 'TRACE', 'QUERY')),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.ENDPOINT_VALID}" CHECK ("endpoint" ~ '^(/[^[:space:]]*|[*])$'),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.LEVEL_VALID}" CHECK ("level" IN ('trace', 'debug', 'info', 'warn', 'error', 'fatal')),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.STATUS_CODE_VALID}" CHECK ("statusCode" >= 100 AND "statusCode" <= 599),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.RESPONSE_TIME_VALID}" CHECK ("responseTime" >= 0 AND "responseTime" < 'Infinity'::double precision),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.CONTENT_LENGTH_VALID}" CHECK ("contentLength" >= 0 AND "contentLength" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND trunc("contentLength") = "contentLength"),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.CONTENT_TYPE_NOT_EMPTY}" CHECK (char_length("contentType") > 0),
             ADD CONSTRAINT "${RESPONSE_LOG_CONSTRAINTS.MESSAGE_NOT_EMPTY}" CHECK (char_length("message") > 0)`,
            { transaction }
        );
        await queryInterface.addIndex(RESPONSE_LOGS_TABLE, {
            fields: ['applicationId', { name: 'timestamp', order: 'DESC' }, 'id'],
            name: RESPONSE_LOG_INDEXES.APPLICATION_TIMESTAMP_INDEX,
            transaction,
        });
        await queryInterface.addIndex(RESPONSE_LOGS_TABLE, {
            fields: ['workspaceId', { name: 'timestamp', order: 'DESC' }, 'id'],
            name: RESPONSE_LOG_INDEXES.WORKSPACE_TIMESTAMP_INDEX,
            transaction,
        });
        await queryInterface.addIndex(RESPONSE_LOGS_TABLE, {
            fields: ['fileId', { name: 'timestamp', order: 'DESC' }, 'id'],
            name: RESPONSE_LOG_INDEXES.FILE_TIMESTAMP_INDEX,
            transaction,
        });
        await queryInterface.addIndex(RESPONSE_LOGS_TABLE, {
            fields: [{ name: 'timestamp', order: 'DESC' }, 'id'],
            name: RESPONSE_LOG_INDEXES.TIMESTAMP_INDEX,
            transaction,
        });
        await queryInterface.addIndex(RESPONSE_LOGS_TABLE, {
            fields: ['requestId', { name: 'timestamp', order: 'DESC' }, 'id'],
            name: RESPONSE_LOG_INDEXES.REQUEST_ID_INDEX,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(RESPONSE_LOGS_TABLE, { transaction });
        await queryInterface.removeConstraint(
            FILES_TABLE,
            FILE_CONSTRAINTS.ID_APPLICATION_ID_UNIQUE,
            {
                transaction,
            }
        );
    });
}
