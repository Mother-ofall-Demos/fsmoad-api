import type { ApplicationModel } from './application.sequelize.ts';
import type { ApplicationTokenModel } from './application-token.sequelize.ts';

export function associateApplicationTokens(
    application: typeof ApplicationModel,
    applicationToken: typeof ApplicationTokenModel
): void {
    application.hasMany(applicationToken, {
        as: 'tokens',
        foreignKey: { name: 'applicationId', allowNull: false },
        sourceKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
    });
    applicationToken.belongsTo(application, {
        as: 'application',
        foreignKey: { name: 'applicationId', allowNull: false },
        targetKey: 'id',
        onUpdate: 'CASCADE',
        onDelete: 'RESTRICT',
    });
}
