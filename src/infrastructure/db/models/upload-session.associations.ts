import type { UploadSessionModel } from './upload-session.sequelize.ts';
import type { UploadSessionFileChunkModel } from './upload-session-file-chunk.sequelize.ts';
import type { WorkspaceModel } from './workspace.sequelize.ts';

export function associateUploadSessions(
    uploadSession: typeof UploadSessionModel,
    fileChunk: typeof UploadSessionFileChunkModel,
    workspace: typeof WorkspaceModel
): void {
    uploadSession.belongsTo(workspace, {
        as: 'workspace',
        foreignKey: { name: 'workspaceId', allowNull: false },
        targetKey: 'id',
        // The migration defines the composite workspace and application foreign key.
        constraints: false,
    });
    uploadSession.hasMany(fileChunk, {
        as: 'fileChunks',
        foreignKey: { name: 'uploadId', allowNull: false },
        sourceKey: 'id',
        // The migrations own both directions of the relationship.
        constraints: false,
    });
}
