import { DataTypes, Model, type Sequelize } from 'sequelize';

import { APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH } from '../../../domain/constants/application-token.constants.ts';
import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { ApplicationTokenRecord } from '../../../domain/schemas/application/application-token.schema.ts';
import {
    APPLICATION_TOKEN_CONSTRAINTS,
    APPLICATION_TOKEN_INDEXES,
} from '../constraints/application-token.constraints.ts';
import { APPLICATION_TOKENS_TABLE, APPLICATIONS_TABLE } from '../tables.ts';

export class ApplicationTokenModel
    extends Model<ApplicationTokenRecord, ApplicationTokenRecord>
    implements ApplicationTokenRecord
{
    declare public id: string;
    declare public applicationId: string;
    declare public name: string;
    declare public keyPrefix: string;
    declare public keyHash: Buffer;
    declare public expiresAt: Date | null;
    declare public revokedAt: Date | null;
    declare public lastUsedAt: Date | null;
    declare public createdAt: Date;
}

export function initApplicationTokenModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof ApplicationTokenModel {
    class InitializedApplicationTokenModel extends ApplicationTokenModel {}

    InitializedApplicationTokenModel.init(
        {
            id: {
                type: DataTypes.UUID,
                primaryKey: true,
                allowNull: false,
                defaultValue: () => idGenerator.generate(),
            },
            applicationId: {
                type: DataTypes.UUID,
                allowNull: false,
                references: { model: APPLICATIONS_TABLE, key: 'id' },
                onUpdate: 'CASCADE',
                onDelete: 'RESTRICT',
            },
            name: { type: DataTypes.TEXT, allowNull: false },
            keyPrefix: {
                type: DataTypes.STRING(APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH),
                allowNull: false,
            },
            keyHash: { type: DataTypes.BLOB, allowNull: false },
            expiresAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
            revokedAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
            lastUsedAt: { type: DataTypes.DATE, allowNull: true, defaultValue: null },
            createdAt: { type: DataTypes.DATE, allowNull: false },
        },
        {
            sequelize: database,
            modelName: 'ApplicationToken',
            tableName: APPLICATION_TOKENS_TABLE,
            timestamps: true,
            updatedAt: false,
            underscored: false,
            freezeTableName: true,
            indexes: [
                {
                    name: APPLICATION_TOKEN_CONSTRAINTS.KEY_PREFIX_UNIQUE,
                    unique: true,
                    fields: ['keyPrefix'],
                },
                { name: APPLICATION_TOKEN_INDEXES.APPLICATION_ID_INDEX, fields: ['applicationId'] },
            ],
        }
    );

    return InitializedApplicationTokenModel;
}
