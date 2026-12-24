import type { ApplicationModel } from './application.sequelize.ts';
import type { FileModel } from './file.sequelize.ts';
import type { ResponseLogModel } from './response-log.sequelize.ts';
import type { WorkspaceModel } from './workspace.sequelize.ts';

export function associateResponseLogs(
    application: typeof ApplicationModel,
    workspace: typeof WorkspaceModel,
    file: typeof FileModel,
    responseLog: typeof ResponseLogModel
): void {
    application.hasMany(responseLog, {
        as: 'responseLogs',
        foreignKey: { name: 'applicationId', allowNull: true },
        sourceKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
    workspace.hasMany(responseLog, {
        as: 'responseLogs',
        foreignKey: { name: 'workspaceId', allowNull: true },
        sourceKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
    file.hasMany(responseLog, {
        as: 'responseLogs',
        foreignKey: { name: 'fileId', allowNull: true },
        sourceKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
    responseLog.belongsTo(application, {
        as: 'application',
        foreignKey: { name: 'applicationId', allowNull: true },
        targetKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
    responseLog.belongsTo(workspace, {
        as: 'workspace',
        foreignKey: { name: 'workspaceId', allowNull: true },
        targetKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
    responseLog.belongsTo(file, {
        as: 'file',
        foreignKey: { name: 'fileId', allowNull: true },
        targetKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
}
