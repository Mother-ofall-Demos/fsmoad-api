import type { ApplicationTokensRepositoryPort } from '../../../domain/ports/application-tokens-repository.port.ts';
import type { ApplicationsRepositoryPort } from '../../../domain/ports/applications-repository.port.ts';
import type { FilesRepositoryPort } from '../../../domain/ports/files-repository.port.ts';
import type { PendingObjectDeletionsPort } from '../../../domain/ports/pending-object-deletions.port.ts';
import type { RequestLogsRepositoryPort } from '../../../domain/ports/request-logs-repository.port.ts';
import type { ResponseLogsRepositoryPort } from '../../../domain/ports/response-logs-repository.port.ts';
import type { StorageRepositoryPort } from '../../../domain/ports/storage-repository.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../domain/ports/upload-sessions-repository.port.ts';
import type { WorkspacesRepositoryPort } from '../../../domain/ports/workspaces-repository.port.ts';

export interface RepositoriesCradle {
    responseLogsRepository: ResponseLogsRepositoryPort;
    requestLogsRepository: RequestLogsRepositoryPort;
    applicationsRepository: ApplicationsRepositoryPort;
    applicationTokensRepository: ApplicationTokensRepositoryPort;
    pendingObjectDeletions: PendingObjectDeletionsPort;
    storageRepository: StorageRepositoryPort;
    workspacesRepository: WorkspacesRepositoryPort;
    filesRepository: FilesRepositoryPort;
    uploadSessionsRepository: UploadSessionsRepositoryPort;
    uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
}

declare module '@fastify/awilix' {
    interface Cradle extends RepositoriesCradle {}
}
