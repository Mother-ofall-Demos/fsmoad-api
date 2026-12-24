import { DataTypes, Model, type Sequelize } from 'sequelize';

import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { FileRecord } from '../../../domain/schemas/file/file.schema.ts';
import { FILE_CONSTRAINTS, FILE_INDEXES } from '../constraints/file.constraints.ts';
import { FILE_NAME_RESERVATION_WHERE } from '../shared/file-name-reservation.ts';
import { FILES_TABLE } from '../tables.ts';

export class FileModel extends Model<FileRecord, FileRecord> implements FileRecord {
    declare public id: FileRecord['id'];
    declare public applicationId: FileRecord['applicationId'];
    declare public workspaceId: FileRecord['workspaceId'];
    declare public objectId: FileRecord['objectId'];
    declare public name: FileRecord['name'];
    declare public namespace: FileRecord['namespace'];
    declare public mimeType: FileRecord['mimeType'];
    declare public extension: FileRecord['extension'];
    declare public checksum: FileRecord['checksum'];
    declare public metadata: FileRecord['metadata'];
    declare public sizeBytes: FileRecord['sizeBytes'];
    declare public status: FileRecord['status'];
    declare public rowVersion: FileRecord['rowVersion'];
    declare public createdAt: FileRecord['createdAt'];
    declare public updatedAt: FileRecord['updatedAt'];
    declare public deletedAt: FileRecord['deletedAt'];
    declare public retentionUntil: FileRecord['retentionUntil'];
    declare public purgedAt: FileRecord['purgedAt'];
    declare public searchTerm: FileRecord['searchTerm'];
}

export function initFileModel(database: Sequelize, idGenerator: IdGeneratorPort): typeof FileModel {
    class InitializedFileModel extends FileModel {}
    InitializedFileModel.init(
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: () => idGenerator.generate(),
            },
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
        {
            sequelize: database,
            modelName: 'File',
            tableName: FILES_TABLE,
            timestamps: true,
            underscored: false,
            freezeTableName: true,
            indexes: [
                { name: FILE_CONSTRAINTS.OBJECT_ID_UNIQUE, fields: ['objectId'], unique: true },
                {
                    name: FILE_CONSTRAINTS.WORKSPACE_NAMESPACE_NAME_UNIQUE,
                    fields: ['workspaceId', 'namespace', 'name'],
                    unique: true,
                    where: FILE_NAME_RESERVATION_WHERE,
                },
                {
                    name: FILE_INDEXES.APPLICATION_WORKSPACE_INDEX,
                    fields: ['applicationId', 'workspaceId'],
                },
            ],
        }
    );
    return InitializedFileModel;
}
