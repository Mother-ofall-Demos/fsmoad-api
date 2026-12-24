import { DataTypes, Model, type Sequelize } from 'sequelize';

import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { ResponseLogRecord } from '../../../domain/schemas/auditing/response.schema.ts';
import { HTTP_METHODS } from '../../../domain/types/auditing/http-method.type.ts';
import { RESPONSE_LEVEL } from '../../../domain/types/auditing/response/response-level.type.ts';
import { RESPONSE_LOG_INDEXES } from '../constraints/response-log.constraints.ts';
import {
    APPLICATIONS_TABLE,
    FILES_TABLE,
    RESPONSE_LOGS_TABLE,
    WORKSPACES_TABLE,
} from '../tables.ts';

export class ResponseLogModel
    extends Model<ResponseLogRecord, ResponseLogRecord>
    implements ResponseLogRecord
{
    declare public id: ResponseLogRecord['id'];
    declare public requestId: ResponseLogRecord['requestId'];
    declare public applicationId: ResponseLogRecord['applicationId'];
    declare public workspaceId: ResponseLogRecord['workspaceId'];
    declare public fileId: ResponseLogRecord['fileId'];
    declare public method: ResponseLogRecord['method'];
    declare public endpoint: ResponseLogRecord['endpoint'];
    declare public level: ResponseLogRecord['level'];
    declare public statusCode: ResponseLogRecord['statusCode'];
    declare public responseTime: ResponseLogRecord['responseTime'];
    declare public contentLength: ResponseLogRecord['contentLength'];
    declare public contentType: ResponseLogRecord['contentType'];
    declare public message: ResponseLogRecord['message'];
    declare public timestamp: ResponseLogRecord['timestamp'];
}

export function initResponseLogModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof ResponseLogModel {
    class InitializedResponseLogModel extends ResponseLogModel {}
    InitializedResponseLogModel.init(
        {
            id: {
                type: DataTypes.UUID,
                allowNull: false,
                primaryKey: true,
                defaultValue: () => idGenerator.generate(),
            },
            requestId: { type: DataTypes.TEXT, allowNull: false },
            applicationId: {
                type: DataTypes.UUID,
                allowNull: true,
                defaultValue: null,
                references: { model: APPLICATIONS_TABLE, key: 'id' },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            workspaceId: {
                type: DataTypes.UUID,
                allowNull: true,
                defaultValue: null,
                references: { model: WORKSPACES_TABLE, key: 'id' },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            fileId: {
                type: DataTypes.UUID,
                allowNull: true,
                defaultValue: null,
                references: { model: FILES_TABLE, key: 'id' },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            method: {
                type: DataTypes.TEXT,
                allowNull: false,
                validate: { isIn: [Object.values(HTTP_METHODS)] },
            },
            endpoint: { type: DataTypes.TEXT, allowNull: false },
            level: {
                type: DataTypes.TEXT,
                allowNull: false,
                validate: { isIn: [Object.values(RESPONSE_LEVEL)] },
            },
            statusCode: { type: DataTypes.DOUBLE, allowNull: false },
            responseTime: { type: DataTypes.DOUBLE, allowNull: false },
            contentLength: { type: DataTypes.DECIMAL, allowNull: false },
            contentType: { type: DataTypes.TEXT, allowNull: false },
            message: { type: DataTypes.TEXT, allowNull: false },
            timestamp: { type: DataTypes.DATE, allowNull: false },
        },
        {
            sequelize: database,
            modelName: 'ResponseLog',
            tableName: RESPONSE_LOGS_TABLE,
            timestamps: false,
            underscored: false,
            freezeTableName: true,
            indexes: [
                {
                    name: RESPONSE_LOG_INDEXES.APPLICATION_TIMESTAMP_INDEX,
                    fields: ['applicationId', { name: 'timestamp', order: 'DESC' }, 'id'],
                },
                {
                    name: RESPONSE_LOG_INDEXES.WORKSPACE_TIMESTAMP_INDEX,
                    fields: ['workspaceId', { name: 'timestamp', order: 'DESC' }, 'id'],
                },
                {
                    name: RESPONSE_LOG_INDEXES.FILE_TIMESTAMP_INDEX,
                    fields: ['fileId', { name: 'timestamp', order: 'DESC' }, 'id'],
                },
                {
                    name: RESPONSE_LOG_INDEXES.TIMESTAMP_INDEX,
                    fields: [{ name: 'timestamp', order: 'DESC' }, 'id'],
                },
                {
                    name: RESPONSE_LOG_INDEXES.REQUEST_ID_INDEX,
                    fields: ['requestId', { name: 'timestamp', order: 'DESC' }, 'id'],
                },
            ],
        }
    );
    return InitializedResponseLogModel;
}
