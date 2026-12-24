import { DataTypes, type QueryInterface } from 'sequelize';

import { UPLOAD_SESSION_CONSTRAINTS } from '../constraints/upload-session.constraints.ts';
import { UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS } from '../constraints/upload-session-file-chunk.constraints.ts';
import { UPLOAD_SESSION_FILE_CHUNKS_TABLE, UPLOAD_SESSIONS_TABLE } from '../tables.ts';

export async function up(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        await queryInterface.createTable(
            UPLOAD_SESSION_FILE_CHUNKS_TABLE,
            {
                id: { type: DataTypes.UUID, primaryKey: true, allowNull: false },
                uploadId: {
                    type: DataTypes.UUID,
                    allowNull: false,
                    references: { model: UPLOAD_SESSIONS_TABLE, key: 'id' },
                    onDelete: 'CASCADE',
                },
                partSign: { type: DataTypes.BIGINT, allowNull: false },
                initialByte: { type: DataTypes.DECIMAL, allowNull: false },
                lastByte: { type: DataTypes.DECIMAL, allowNull: false },
                status: { type: DataTypes.TEXT, allowNull: false },
                totalCommittedOffset: {
                    type: DataTypes.DECIMAL,
                    allowNull: false,
                    defaultValue: '0',
                },
                objectId: { type: DataTypes.TEXT, allowNull: false },
                createdAt: { type: DataTypes.DATE, allowNull: false },
                completedAt: { type: DataTypes.DATE, allowNull: true },
            },
            { transaction }
        );
        await queryInterface.sequelize.query(
            String.raw`ALTER TABLE "${UPLOAD_SESSION_FILE_CHUNKS_TABLE}"
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.UPLOAD_ID_ID_UNIQUE}" UNIQUE ("uploadId", "id"),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.UPLOAD_ID_PART_SIGN_UNIQUE}" UNIQUE ("uploadId", "partSign"),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.OBJECT_ID_UNIQUE}" UNIQUE ("objectId"),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.PART_SIGN_VALID}" CHECK ("partSign" BETWEEN 1 AND 9007199254740991),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.INITIAL_BYTE_VALID}" CHECK ("initialByte" >= 0 AND "initialByte" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND scale("initialByte") = 0),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.LAST_BYTE_VALID}" CHECK ("lastByte" >= "initialByte" AND "lastByte" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND scale("lastByte") = 0),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.STATUS_VALID}" CHECK ("status" IN ('created', 'uploading', 'completed', 'aborted', 'failed')),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.TOTAL_COMMITTED_OFFSET_VALID}" CHECK ("totalCommittedOffset" >= 0 AND "totalCommittedOffset" NOT IN ('NaN'::numeric, 'Infinity'::numeric) AND scale("totalCommittedOffset") = 0),
             ADD CONSTRAINT "${UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.OBJECT_ID_VALID}" CHECK ("objectId" ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}/upload-[0-9]{10}\.part$')`,
            { transaction }
        );
        // A caller can reserve a session and its first identified chunk in the same transaction.
        await queryInterface.sequelize.query(
            `ALTER TABLE "${UPLOAD_SESSIONS_TABLE}"
             ADD COLUMN "lastChunkUploadedId" UUID,
             ADD CONSTRAINT "${UPLOAD_SESSION_CONSTRAINTS.LAST_CHUNK_UPLOADED_ID_FOREIGN_KEY}"
             FOREIGN KEY ("id", "lastChunkUploadedId") REFERENCES "${UPLOAD_SESSION_FILE_CHUNKS_TABLE}" ("uploadId", "id")
             DEFERRABLE INITIALLY DEFERRED`,
            { transaction }
        );
    });
}

export async function down(queryInterface: QueryInterface): Promise<void> {
    await queryInterface.sequelize.transaction(async (transaction) => {
        // Dropping the reference column also drops its foreign key so this migration can be reapplied.
        await queryInterface.sequelize.query(
            `ALTER TABLE "${UPLOAD_SESSIONS_TABLE}" DROP COLUMN "lastChunkUploadedId"`,
            { transaction }
        );
        await queryInterface.dropTable(UPLOAD_SESSION_FILE_CHUNKS_TABLE, { transaction });
    });
}
