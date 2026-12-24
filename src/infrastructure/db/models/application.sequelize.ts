import { DataTypes, Model, type Sequelize } from 'sequelize';

import {
    APPLICATION_DEFAULT_QUOTA_BYTES,
    APPLICATION_DEFAULT_RESERVED_BYTES,
    APPLICATION_DEFAULT_USED_BYTES,
} from '../../../domain/constants/application.constants.ts';
import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { ApplicationRecord } from '../../../domain/schemas/application/application.schema.ts';
import { APPLICATION_STATUS } from '../../../domain/types/application/status.type.ts';
import { APPLICATION_INDEXES } from '../constraints/application.constraints.ts';
import { APPLICATIONS_TABLE } from '../tables.ts';

export class ApplicationModel
    extends Model<ApplicationRecord, ApplicationRecord>
    implements ApplicationRecord
{
    declare public id: ApplicationRecord['id'];
    declare public name: ApplicationRecord['name'];
    declare public status: ApplicationRecord['status'];
    declare public quotaBytes: string;
    declare public usedBytes: string;
    declare public reservedBytes: string;
    declare public createdAt: Date;
    declare public updatedAt: Date;
}

/** Each container receives an independent model class; initialization never synchronizes tables. */
export function initApplicationModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof ApplicationModel {
    class InitializedApplicationModel extends ApplicationModel {}

    InitializedApplicationModel.init(
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: () => idGenerator.generate(),
            },
            name: { type: DataTypes.TEXT, allowNull: false },
            status: {
                type: DataTypes.TEXT,
                allowNull: false,
                validate: { isIn: [Object.values(APPLICATION_STATUS)] },
            },
            quotaBytes: {
                type: DataTypes.BIGINT,
                allowNull: false,
                defaultValue: APPLICATION_DEFAULT_QUOTA_BYTES.toString(),
            },
            usedBytes: {
                type: DataTypes.BIGINT,
                allowNull: false,
                defaultValue: APPLICATION_DEFAULT_USED_BYTES.toString(),
            },
            reservedBytes: {
                type: DataTypes.BIGINT,
                allowNull: false,
                defaultValue: APPLICATION_DEFAULT_RESERVED_BYTES.toString(),
            },
            createdAt: { type: DataTypes.DATE, allowNull: false },
            updatedAt: { type: DataTypes.DATE, allowNull: false },
        },
        {
            sequelize: database,
            modelName: 'Application',
            tableName: APPLICATIONS_TABLE,
            timestamps: true,
            underscored: false,
            freezeTableName: true,
            indexes: [{ name: APPLICATION_INDEXES.STATUS_INDEX, fields: ['status'] }],
        }
    );

    return InitializedApplicationModel;
}
