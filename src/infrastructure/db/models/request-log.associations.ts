import type { ApplicationModel } from './application.sequelize.ts';
import type { RequestLogModel } from './request-log.sequelize.ts';

export function associateRequestLogs(
    application: typeof ApplicationModel,
    requestLog: typeof RequestLogModel
): void {
    application.hasMany(requestLog, {
        as: 'requestLogs',
        foreignKey: { name: 'applicationId', allowNull: true },
        sourceKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
    requestLog.belongsTo(application, {
        as: 'application',
        foreignKey: { name: 'applicationId', allowNull: true },
        targetKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'SET NULL',
    });
}
