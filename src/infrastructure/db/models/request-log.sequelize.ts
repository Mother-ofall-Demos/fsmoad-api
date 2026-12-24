import { DataTypes, Model, type Sequelize } from 'sequelize';

import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { RequestLogRecord } from '../../../domain/schemas/auditing/request.schema.ts';
import { HTTP_METHODS } from '../../../domain/types/auditing/http-method.type.ts';
import { REQUEST_LOG_INDEXES } from '../constraints/request-log.constraints.ts';
import { APPLICATIONS_TABLE, REQUEST_LOGS_TABLE } from '../tables.ts';

export class RequestLogModel
    extends Model<RequestLogRecord, RequestLogRecord>
    implements RequestLogRecord
{
    declare public id: RequestLogRecord['id'];
    declare public requestId: RequestLogRecord['requestId'];
    declare public method: RequestLogRecord['method'];
    declare public action: RequestLogRecord['action'];
    declare public endpoint: RequestLogRecord['endpoint'];
    declare public details: RequestLogRecord['details'];
    declare public applicationId: RequestLogRecord['applicationId'];
    declare public timestamp: RequestLogRecord['timestamp'];
}

export function initRequestLogModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof RequestLogModel {
    class InitializedRequestLogModel extends RequestLogModel {}

    InitializedRequestLogModel.init(
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: () => idGenerator.generate(),
            },
            requestId: { type: DataTypes.TEXT, allowNull: false },
            method: {
                type: DataTypes.TEXT,
                allowNull: false,
                validate: { isIn: [Object.values(HTTP_METHODS)] },
            },
            action: { type: DataTypes.TEXT, allowNull: false },
            endpoint: { type: DataTypes.TEXT, allowNull: false },
            details: { type: DataTypes.JSONB, allowNull: false },
            applicationId: {
                type: DataTypes.UUID,
                allowNull: true,
                defaultValue: null,
                references: { model: APPLICATIONS_TABLE, key: 'id' },
                onUpdate: 'CASCADE',
                onDelete: 'SET NULL',
            },
            timestamp: { type: DataTypes.DATE, allowNull: false },
        },
        {
            sequelize: database,
            modelName: 'RequestLog',
            tableName: REQUEST_LOGS_TABLE,
            timestamps: false,
            underscored: false,
            freezeTableName: true,
            indexes: [
                {
                    name: REQUEST_LOG_INDEXES.APPLICATION_TIMESTAMP_INDEX,
                    fields: ['applicationId', { name: 'timestamp', order: 'DESC' }, 'id'],
                },
                {
                    name: REQUEST_LOG_INDEXES.TIMESTAMP_INDEX,
                    fields: [{ name: 'timestamp', order: 'DESC' }, 'id'],
                },
                {
                    name: REQUEST_LOG_INDEXES.REQUEST_ID_INDEX,
                    fields: ['requestId', { name: 'timestamp', order: 'DESC' }, 'id'],
                },
            ],
        }
    );

    return InitializedRequestLogModel;
}
