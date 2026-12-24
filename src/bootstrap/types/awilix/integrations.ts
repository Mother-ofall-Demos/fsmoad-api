import type { Sequelize } from 'sequelize';

import type { ApplicationModel } from '../../../infrastructure/db/models/application.sequelize.ts';
import type { ApplicationTokenModel } from '../../../infrastructure/db/models/application-token.sequelize.ts';
import type { FileModel } from '../../../infrastructure/db/models/file.sequelize.ts';
import type { RequestLogModel } from '../../../infrastructure/db/models/request-log.sequelize.ts';
import type { ResponseLogModel } from '../../../infrastructure/db/models/response-log.sequelize.ts';
import type { UploadSessionModel } from '../../../infrastructure/db/models/upload-session.sequelize.ts';
import type { UploadSessionFileChunkModel } from '../../../infrastructure/db/models/upload-session-file-chunk.sequelize.ts';
import type { WorkspaceModel } from '../../../infrastructure/db/models/workspace.sequelize.ts';

export interface IntegrationsCradle {
    integrations: {
        databases: {
            data: {
                dbInstance: Sequelize;
                models: {
                    application: typeof ApplicationModel;
                    applicationToken: typeof ApplicationTokenModel;
                    requestLog: typeof RequestLogModel;
                    responseLog: typeof ResponseLogModel;
                    workspace: typeof WorkspaceModel;
                    file: typeof FileModel;
                    uploadSession: typeof UploadSessionModel;
                    uploadSessionFileChunk: typeof UploadSessionFileChunkModel;
                };
            };
        };
    };
}

declare module '@fastify/awilix' {
    interface Cradle extends IntegrationsCradle {}
}
