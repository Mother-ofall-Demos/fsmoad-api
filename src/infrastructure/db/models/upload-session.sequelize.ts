import { DataTypes, Model, type Sequelize } from 'sequelize';

import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { UploadSessionRecord } from '../../../domain/schemas/upload-session/upload-session.schema.ts';
import {
    UPLOAD_SESSION_CONSTRAINTS,
    UPLOAD_SESSION_INDEXES,
} from '../constraints/upload-session.constraints.ts';
import { UPLOAD_SESSION_NAME_RESERVATION_WHERE } from '../shared/file-name-reservation.ts';
import { UPLOAD_SESSIONS_TABLE } from '../tables.ts';

export class UploadSessionModel
    extends Model<UploadSessionRecord, UploadSessionRecord>
    implements UploadSessionRecord
{
    declare public id: UploadSessionRecord['id'];
    declare public applicationId: UploadSessionRecord['applicationId'];
    declare public workspaceId: UploadSessionRecord['workspaceId'];
    declare public name: UploadSessionRecord['name'];
    declare public namespace: UploadSessionRecord['namespace'];
    declare public mimeType: UploadSessionRecord['mimeType'];
    declare public extension: UploadSessionRecord['extension'];
    declare public totalSizeBytes: UploadSessionRecord['totalSizeBytes'];
    declare public partsOnDemand: boolean;
    declare public metadata: UploadSessionRecord['metadata'];
    declare public status: UploadSessionRecord['status'];
    declare public lastChunkUploadedId: UploadSessionRecord['lastChunkUploadedId'];
    declare public createdAt: UploadSessionRecord['createdAt'];
    declare public lastChunkUploadedAt: UploadSessionRecord['lastChunkUploadedAt'];
    declare public completedAt: UploadSessionRecord['completedAt'];
    declare public filePublicationMetadata: UploadSessionRecord['filePublicationMetadata'];
    declare public expiresAt: UploadSessionRecord['expiresAt'];
    declare public searchTerm: UploadSessionRecord['searchTerm'];
}

export function initUploadSessionModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof UploadSessionModel {
    class InitializedUploadSessionModel extends UploadSessionModel {}
    InitializedUploadSessionModel.init(
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: () => idGenerator.generate(),
            },
            applicationId: { type: DataTypes.UUID, allowNull: false },
            workspaceId: { type: DataTypes.UUID, allowNull: false },
            name: { type: DataTypes.TEXT, allowNull: false },
            namespace: { type: DataTypes.TEXT, allowNull: false },
            mimeType: { type: DataTypes.TEXT, allowNull: false },
            extension: { type: DataTypes.TEXT, allowNull: false },
            totalSizeBytes: { type: DataTypes.DECIMAL, allowNull: false },
            partsOnDemand: { type: DataTypes.BOOLEAN, allowNull: false, defaultValue: false },
            metadata: { type: DataTypes.JSONB, allowNull: false },
            status: { type: DataTypes.TEXT, allowNull: false },
            lastChunkUploadedId: { type: DataTypes.UUID, allowNull: true },
            createdAt: { type: DataTypes.DATE, allowNull: false },
            lastChunkUploadedAt: { type: DataTypes.DATE, allowNull: true },
            completedAt: { type: DataTypes.DATE, allowNull: true },
            filePublicationMetadata: { type: DataTypes.JSONB, allowNull: true },
            expiresAt: { type: DataTypes.DATE, allowNull: false },
            searchTerm: { type: DataTypes.TEXT, allowNull: false },
        },
        {
            sequelize: database,
            modelName: 'UploadSession',
            tableName: UPLOAD_SESSIONS_TABLE,
            timestamps: false,
            underscored: false,
            freezeTableName: true,
            indexes: [
                {
                    name: UPLOAD_SESSION_CONSTRAINTS.WORKSPACE_NAMESPACE_NAME_UNIQUE,
                    fields: ['workspaceId', 'namespace', 'name'],
                    unique: true,
                    where: UPLOAD_SESSION_NAME_RESERVATION_WHERE,
                },
                {
                    name: UPLOAD_SESSION_INDEXES.APPLICATION_WORKSPACE_INDEX,
                    fields: ['applicationId', 'workspaceId'],
                },
            ],
        }
    );
    return InitializedUploadSessionModel;
}
