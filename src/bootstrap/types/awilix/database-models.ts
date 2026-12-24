import type { ApplicationModel } from '../../../infrastructure/db/models/application.sequelize.ts';
import type { ApplicationTokenModel } from '../../../infrastructure/db/models/application-token.sequelize.ts';
import type { FileModel } from '../../../infrastructure/db/models/file.sequelize.ts';
import type { RequestLogModel } from '../../../infrastructure/db/models/request-log.sequelize.ts';
import type { ResponseLogModel } from '../../../infrastructure/db/models/response-log.sequelize.ts';
import type { UploadSessionModel } from '../../../infrastructure/db/models/upload-session.sequelize.ts';
import type { UploadSessionFileChunkModel } from '../../../infrastructure/db/models/upload-session-file-chunk.sequelize.ts';
import type { WorkspaceModel } from '../../../infrastructure/db/models/workspace.sequelize.ts';

export interface DatabaseModelsCradle {
    responseLogModel: typeof ResponseLogModel;
    requestLogModel: typeof RequestLogModel;
    applicationModel: typeof ApplicationModel;
    applicationTokenModel: typeof ApplicationTokenModel;
    workspaceModel: typeof WorkspaceModel;
    fileModel: typeof FileModel;
    uploadSessionModel: typeof UploadSessionModel;
    uploadSessionFileChunkModel: typeof UploadSessionFileChunkModel;
}

declare module '@fastify/awilix' {
    interface Cradle extends DatabaseModelsCradle {}
}
