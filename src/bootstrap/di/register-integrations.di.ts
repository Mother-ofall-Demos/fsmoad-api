import type { Cradle } from '@fastify/awilix';
import { asFunction, type AwilixContainer, Lifetime } from 'awilix';

import { initApplicationModel } from '../../infrastructure/db/models/application.sequelize.ts';
import { associateApplicationTokens } from '../../infrastructure/db/models/application-token.associations.ts';
import { initApplicationTokenModel } from '../../infrastructure/db/models/application-token.sequelize.ts';
import { associateFiles } from '../../infrastructure/db/models/file.associations.ts';
import { initFileModel } from '../../infrastructure/db/models/file.sequelize.ts';
import { associateRequestLogs } from '../../infrastructure/db/models/request-log.associations.ts';
import { initRequestLogModel } from '../../infrastructure/db/models/request-log.sequelize.ts';
import { associateResponseLogs } from '../../infrastructure/db/models/response-log.associations.ts';
import { initResponseLogModel } from '../../infrastructure/db/models/response-log.sequelize.ts';
import { associateUploadSessions } from '../../infrastructure/db/models/upload-session.associations.ts';
import { initUploadSessionModel } from '../../infrastructure/db/models/upload-session.sequelize.ts';
import { initUploadSessionFileChunkModel } from '../../infrastructure/db/models/upload-session-file-chunk.sequelize.ts';
import { initWorkspaceModel } from '../../infrastructure/db/models/workspace.sequelize.ts';

export function registerIntegrations(container: AwilixContainer<Cradle>): void {
    container.register({
        integrations: asFunction(
            ({ dbInstance, idGenerator }: Cradle) => {
                const application = initApplicationModel(dbInstance, idGenerator);
                const applicationToken = initApplicationTokenModel(dbInstance, idGenerator);
                const requestLog = initRequestLogModel(dbInstance, idGenerator);
                const workspace = initWorkspaceModel(dbInstance, idGenerator);
                const file = initFileModel(dbInstance, idGenerator);
                const responseLog = initResponseLogModel(dbInstance, idGenerator);
                const uploadSession = initUploadSessionModel(dbInstance, idGenerator);
                const uploadSessionFileChunk = initUploadSessionFileChunkModel(
                    dbInstance,
                    idGenerator
                );

                // associate entities
                associateApplicationTokens(application, applicationToken);
                associateRequestLogs(application, requestLog);
                associateFiles(workspace, file);
                associateResponseLogs(application, workspace, file, responseLog);
                associateUploadSessions(uploadSession, uploadSessionFileChunk, workspace);

                return {
                    databases: {
                        data: {
                            dbInstance,
                            models: {
                                application,
                                applicationToken,
                                requestLog,
                                responseLog,
                                workspace,
                                file,
                                uploadSession,
                                uploadSessionFileChunk,
                            },
                        },
                    },
                };
            },
            { lifetime: Lifetime.SINGLETON }
        ),
    });
}
