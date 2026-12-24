import { DataTypes, Op, type QueryInterface } from 'sequelize';

import { FILE_CONSTRAINTS, FILE_INDEXES } from '../constraints/file.constraints.ts';
import { WORKSPACE_CONSTRAINTS } from '../constraints/workspace.constraints.ts';
import { FILES_TABLE, WORKSPACES_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.addConstraint(WORKSPACES_TABLE, {
            name: WORKSPACE_CONSTRAINTS.ID_APPLICATION_ID_UNIQUE,
            type: 'unique',
            fields: ['id', 'applicationId'],
            transaction,
        });
        await queryInterface.createTable(
            FILES_TABLE,
            {
                id: { type: DataTypes.UUID, allowNull: false },
                applicationId: { type: DataTypes.UUID, allowNull: false },
                workspaceId: { type: DataTypes.UUID, allowNull: false },
                objectId: { type: DataTypes.UUID, allowNull: false },
                name: { type: DataTypes.TEXT, allowNull: false },
                namespace: { type: DataTypes.TEXT, allowNull: false },
                mimeType: { type: DataTypes.TEXT, allowNull: false },
                extension: { type: DataTypes.TEXT, allowNull: false },
                checksum: { type: DataTypes.TEXT, allowNull: false },
                metadata: { type: DataTypes.JSONB, allowNull: false },
                sizeBytes: { type: DataTypes.DECIMAL, allowNull: false },
                status: { type: DataTypes.TEXT, allowNull: false },
                rowVersion: { type: DataTypes.DECIMAL, allowNull: false },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                updatedAt: { type: DataTypes.DATE, allowNull: false },
                deletedAt: { type: DataTypes.DATE, allowNull: true },
                retentionUntil: { type: DataTypes.DATE, allowNull: true },
                purgedAt: { type: DataTypes.DATE, allowNull: true },
                searchTerm: { type: DataTypes.TEXT, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addConstraint(FILES_TABLE, {
            name: FILE_CONSTRAINTS.PRIMARY_KEY,
            type: 'primary key',
            fields: ['id'],
            transaction,
        });
        await queryInterface.addIndex(FILES_TABLE, ['workspaceId', 'namespace', 'name'], {
            name: FILE_CONSTRAINTS.WORKSPACE_NAMESPACE_NAME_UNIQUE,
            unique: true,
            where: {
                status: { [Op.ne]: 'failed' },
                [Op.or]: [{ status: { [Op.ne]: 'deleted' } }, { purgedAt: null }],
            },
            transaction,
        });
        await queryInterface.sequelize.query(
            String.raw`ALTER TABLE "${FILES_TABLE}"
             ADD CONSTRAINT "${FILE_CONSTRAINTS.WORKSPACE_APPLICATION_FOREIGN_KEY}"
             FOREIGN KEY ("workspaceId", "applicationId") REFERENCES "${WORKSPACES_TABLE}" ("id", "applicationId")
             ON UPDATE CASCADE ON DELETE RESTRICT,
             ADD CONSTRAINT "${FILE_CONSTRAINTS.NAME_VALID}" CHECK ("name" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.NAMESPACE_LENGTH}" CHECK (char_length("namespace") BETWEEN 1 AND 64),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.MIME_TYPE_VALID}" CHECK ("mimeType" ~ '^[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+\-]*/[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+\-]*$'),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.EXTENSION_VALID}" CHECK ("extension" ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,19}$'),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.SEARCH_TERM_NOT_EMPTY}" CHECK (char_length("searchTerm") > 0),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.CHECKSUM_VALID}" CHECK ("checksum" ~ '^[a-fA-F0-9]{64}$'),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.METADATA_OBJECT}" CHECK (jsonb_typeof("metadata") = 'object'),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.SIZE_BYTES_VALID}" CHECK ("sizeBytes" >= 0 AND "sizeBytes" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND trunc("sizeBytes") = "sizeBytes"),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.ROW_VERSION_VALID}" CHECK ("rowVersion" >= 0 AND "rowVersion" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND trunc("rowVersion") = "rowVersion"),
             ADD CONSTRAINT "${FILE_CONSTRAINTS.STATUS_VALID}" CHECK ("status" IN ('pending', 'processing', 'READY', 'failed', 'deleted'))`,
            { transaction }
        );
        await queryInterface.addIndex(FILES_TABLE, ['objectId'], {
            name: FILE_CONSTRAINTS.OBJECT_ID_UNIQUE,
            unique: true,
            transaction,
        });
        await queryInterface.addIndex(FILES_TABLE, ['applicationId', 'workspaceId'], {
            name: FILE_INDEXES.APPLICATION_WORKSPACE_INDEX,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(FILES_TABLE, { transaction });
        await queryInterface.removeConstraint(
            WORKSPACES_TABLE,
            WORKSPACE_CONSTRAINTS.ID_APPLICATION_ID_UNIQUE,
            {
                transaction,
            }
        );
    });
}
