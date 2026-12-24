import type { FileModel } from './file.sequelize.ts';
import type { WorkspaceModel } from './workspace.sequelize.ts';

export function associateFiles(workspace: typeof WorkspaceModel, file: typeof FileModel): void {
    file.belongsTo(workspace, {
        as: 'workspace',
        foreignKey: { name: 'workspaceId', allowNull: false },
        targetKey: 'id',
        // The migration defines the composite workspace and application foreign key.
        constraints: false,
    });
}
