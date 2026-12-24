import { DataTypes, Model, type Sequelize } from 'sequelize';

import { DEFAULT_FILE_CHUNK_TOTAL_COMMITTED_OFFSET } from '../../../domain/constants/upload-session.constants.ts';
import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { UploadSessionFileChunkRecord } from '../../../domain/schemas/upload-session/file-chunk.schema.ts';
import { UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS } from '../constraints/upload-session-file-chunk.constraints.ts';
import { UPLOAD_SESSION_FILE_CHUNKS_TABLE } from '../tables.ts';

export class UploadSessionFileChunkModel
    extends Model<UploadSessionFileChunkRecord, UploadSessionFileChunkRecord>
    implements UploadSessionFileChunkRecord
{
    declare public id: UploadSessionFileChunkRecord['id'];
    declare public uploadId: UploadSessionFileChunkRecord['uploadId'];
    declare public partSign: UploadSessionFileChunkRecord['partSign'];
    declare public initialByte: UploadSessionFileChunkRecord['initialByte'];
    declare public lastByte: UploadSessionFileChunkRecord['lastByte'];
    declare public status: UploadSessionFileChunkRecord['status'];
    declare public totalCommittedOffset: UploadSessionFileChunkRecord['totalCommittedOffset'];
    declare public objectId: UploadSessionFileChunkRecord['objectId'];
    declare public createdAt: UploadSessionFileChunkRecord['createdAt'];
    declare public completedAt: UploadSessionFileChunkRecord['completedAt'];
}

export function initUploadSessionFileChunkModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof UploadSessionFileChunkModel {
    class InitializedUploadSessionFileChunkModel extends UploadSessionFileChunkModel {}
    InitializedUploadSessionFileChunkModel.init(
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: () => idGenerator.generate(),
            },
            uploadId: { type: DataTypes.UUID, allowNull: false },
            partSign: { type: DataTypes.BIGINT, allowNull: false },
            initialByte: { type: DataTypes.DECIMAL, allowNull: false },
            lastByte: { type: DataTypes.DECIMAL, allowNull: false },
            status: { type: DataTypes.TEXT, allowNull: false },
            totalCommittedOffset: {
                type: DataTypes.DECIMAL,
                allowNull: false,
                defaultValue: DEFAULT_FILE_CHUNK_TOTAL_COMMITTED_OFFSET.toString(),
            },
            objectId: { type: DataTypes.TEXT, allowNull: false },
            createdAt: { type: DataTypes.DATE, allowNull: false },
            completedAt: { type: DataTypes.DATE, allowNull: true },
        },
        {
            sequelize: database,
            modelName: 'UploadSessionFileChunk',
            tableName: UPLOAD_SESSION_FILE_CHUNKS_TABLE,
            timestamps: false,
            underscored: false,
            freezeTableName: true,
            indexes: [
                {
                    name: UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.UPLOAD_ID_ID_UNIQUE,
                    fields: ['uploadId', 'id'],
                    unique: true,
                },
                {
                    name: UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.UPLOAD_ID_PART_SIGN_UNIQUE,
                    fields: ['uploadId', 'partSign'],
                    unique: true,
                },
                {
                    name: UPLOAD_SESSION_FILE_CHUNK_CONSTRAINTS.OBJECT_ID_UNIQUE,
                    fields: ['objectId'],
                    unique: true,
                },
            ],
        }
    );
    return InitializedUploadSessionFileChunkModel;
}
