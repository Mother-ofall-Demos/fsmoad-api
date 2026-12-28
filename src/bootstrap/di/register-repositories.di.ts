import type { Cradle } from '@fastify/awilix';
import { asClass, type AwilixContainer, Lifetime } from 'awilix';

import { SequelizeApplicationTokensRepository } from '../../infrastructure/db/repositories/application-tokens/sequelize-application-tokens.repository.ts';
import { SequelizeApplicationsRepository } from '../../infrastructure/db/repositories/applications/sequelize-applications.repository.ts';
import { SequelizeRequestLogsRepository } from '../../infrastructure/db/repositories/auditing/sequelize-request-logs.repository.ts';
import { SequelizeResponseLogsRepository } from '../../infrastructure/db/repositories/auditing/sequelize-response-logs.repository.ts';
import { SequelizeFilesRepository } from '../../infrastructure/db/repositories/files/sequelize-files.repository.ts';
import { SequelizePendingObjectDeletions } from '../../infrastructure/db/repositories/storage/sequelize-pending-object-deletions.ts';
import { SequelizeStorageRepository } from '../../infrastructure/db/repositories/storage/sequelize-storage.repository.ts';
import { SequelizeUploadSessionFileChunksRepository } from '../../infrastructure/db/repositories/upload-sessions/sequelize-upload-session-file-chunks.repository.ts';
import { SequelizeUploadSessionsRepository } from '../../infrastructure/db/repositories/upload-sessions/sequelize-upload-sessions.repository.ts';
import { SequelizeWorkspacesRepository } from '../../infrastructure/db/repositories/workspaces/sequelize-workspaces.repository.ts';

export function registerRepositories(container: AwilixContainer<Cradle>): void {
    container.register({
        responseLogsRepository: asClass(SequelizeResponseLogsRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        requestLogsRepository: asClass(SequelizeRequestLogsRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        applicationsRepository: asClass(SequelizeApplicationsRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        applicationTokensRepository: asClass(SequelizeApplicationTokensRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        pendingObjectDeletions: asClass(SequelizePendingObjectDeletions, {
            lifetime: Lifetime.SCOPED,
        }),
        storageRepository: asClass(SequelizeStorageRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        workspacesRepository: asClass(SequelizeWorkspacesRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        filesRepository: asClass(SequelizeFilesRepository, { lifetime: Lifetime.SCOPED }),
        uploadSessionsRepository: asClass(SequelizeUploadSessionsRepository, {
            lifetime: Lifetime.SCOPED,
        }),
        uploadSessionFileChunksRepository: asClass(SequelizeUploadSessionFileChunksRepository, {
            lifetime: Lifetime.SCOPED,
        }),
    });
}
