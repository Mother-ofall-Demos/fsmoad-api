import { DataTypes, Model, type Sequelize } from 'sequelize';

import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { WorkspaceRecord } from '../../../domain/schemas/workspace/workspace.schema.ts';
import { WORKSPACE_CONSTRAINTS, WORKSPACE_INDEXES } from '../constraints/workspace.constraints.ts';
import { APPLICATIONS_TABLE, WORKSPACES_TABLE } from '../tables.ts';

export class WorkspaceModel
    extends Model<WorkspaceRecord, WorkspaceRecord>
    implements WorkspaceRecord
{
    declare public id: string;
    declare public applicationId: string;
    declare public title: string;
    declare public description: string;
    declare public name: string;
    declare public slug: string;
    declare public createdAt: Date;
    declare public updatedAt: Date;
}

export function initWorkspaceModel(
    database: Sequelize,
    idGenerator: IdGeneratorPort
): typeof WorkspaceModel {
    class InitializedWorkspaceModel extends WorkspaceModel {}
    InitializedWorkspaceModel.init(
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
            title: { type: DataTypes.TEXT, allowNull: false },
            description: { type: DataTypes.TEXT, allowNull: false },
            name: { type: DataTypes.TEXT, allowNull: false },
            slug: { type: DataTypes.TEXT, allowNull: false },
            createdAt: { type: DataTypes.DATE, allowNull: false },
            updatedAt: { type: DataTypes.DATE, allowNull: false },
        },
        {
            sequelize: database,
            modelName: 'Workspace',
            tableName: WORKSPACES_TABLE,
            timestamps: true,
            underscored: false,
            freezeTableName: true,
            indexes: [
                { name: WORKSPACE_INDEXES.APPLICATION_ID_INDEX, fields: ['applicationId'] },
                {
                    name: WORKSPACE_CONSTRAINTS.NAME_UNIQUE,
                    fields: ['applicationId', 'name'],
                    unique: true,
                },
                {
                    name: WORKSPACE_CONSTRAINTS.SLUG_UNIQUE,
                    fields: ['applicationId', 'slug'],
                    unique: true,
                },
            ],
        }
    );
    return InitializedWorkspaceModel;
}
