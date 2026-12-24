import { DataTypes, Op, type QueryInterface } from 'sequelize';

import {
    UPLOAD_SESSION_CONSTRAINTS,
    UPLOAD_SESSION_INDEXES,
} from '../constraints/upload-session.constraints.ts';
import { UPLOAD_SESSIONS_TABLE, WORKSPACES_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(
            UPLOAD_SESSIONS_TABLE,
            {
                id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
                applicationId: { type: DataTypes.UUID, allowNull: false },
                workspaceId: { type: DataTypes.UUID, allowNull: false },
                name: { type: DataTypes.TEXT, allowNull: false },
                namespace: { type: DataTypes.TEXT, allowNull: false },
                mimeType: { type: DataTypes.TEXT, allowNull: false },
                extension: { type: DataTypes.TEXT, allowNull: false },
                totalSizeBytes: { type: DataTypes.DECIMAL, allowNull: false },
                metadata: { type: DataTypes.JSONB, allowNull: false },
                filePublicationMetadata: { type: DataTypes.JSONB, allowNull: true },
                status: { type: DataTypes.TEXT, allowNull: false },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                lastChunkUploadedAt: { type: DataTypes.DATE, allowNull: true },
                completedAt: { type: DataTypes.DATE, allowNull: true },
                expiresAt: { type: DataTypes.DATE, allowNull: false },
                searchTerm: { type: DataTypes.TEXT, allowNull: false },
            },
            { transaction }
        );
        await queryInterface.addIndex(UPLOAD_SESSIONS_TABLE, ['workspaceId', 'namespace', 'name'], {
            name: UPLOAD_SESSION_CONSTRAINTS.WORKSPACE_NAMESPACE_NAME_UNIQUE,
            unique: true,
            where: { status: { [Op.in]: ['created', 'uploading', 'committing', 'completed'] } },
            transaction,
        });
        await queryInterface.sequelize.query(
            String.raw`ALTER TABLE "${UPLOAD_SESSIONS_TABLE}"
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.WORKSPACE_APPLICATION_FOREIGN_KEY}"
             FOREIGN KEY ("workspaceId", "applicationId") REFERENCES "${WORKSPACES_TABLE}" ("id", "applicationId")
             ON UPDATE CASCADE ON DELETE RESTRICT,
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.NAME_VALID}" CHECK ("name" ~ '^[a-z0-9]+(-[a-z0-9]+)*$'),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.NAMESPACE_LENGTH}" CHECK (char_length("namespace") BETWEEN 1 AND 64),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.MIME_TYPE_VALID}" CHECK ("mimeType" ~ '^[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+\-]*/[a-zA-Z0-9][a-zA-Z0-9!#$&^_.+\-]*$'),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.EXTENSION_VALID}" CHECK ("extension" ~ '^[a-zA-Z0-9][a-zA-Z0-9_-]{0,19}$'),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.SEARCH_TERM_NOT_EMPTY}" CHECK (char_length("searchTerm") > 0),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.METADATA_OBJECT}" CHECK (jsonb_typeof("metadata") = 'object'),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.TOTAL_SIZE_BYTES_VALID}" CHECK ("totalSizeBytes" >= 0 AND "totalSizeBytes" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND scale("totalSizeBytes") = 0),
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.STATUS_VALID}" CHECK ("status" IN ('created', 'uploading', 'committing', 'completed', 'aborted', 'expired', 'failed'))`,
            { transaction }
        );
        await queryInterface.addIndex(UPLOAD_SESSIONS_TABLE, ['applicationId', 'workspaceId'], {
            name: UPLOAD_SESSION_INDEXES.APPLICATION_WORKSPACE_INDEX,
            transaction,
        });
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.dropTable(UPLOAD_SESSIONS_TABLE, { transaction });
    });
}
