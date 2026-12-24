import type { Application } from '../../../domain/entities/application/application.entity.ts';
import type { ApplicationToken } from '../../../domain/entities/application/application-token.entity.ts';
import type { RequestLog } from '../../../domain/entities/auditing/request/log.entity.ts';
import type { ResponseLog } from '../../../domain/entities/auditing/response/log.entity.ts';
import type { File } from '../../../domain/entities/file/file.entity.ts';
import type { UpdateSessionFileChunk } from '../../../domain/entities/upload-session/file-chunk.entity.ts';
import type { UploadSession } from '../../../domain/entities/upload-session/session.entity.ts';
import type { Workspace } from '../../../domain/entities/workspace/workspace.entity.ts';
import type {
    ApplicationDTOData,
    ApplicationRecord,
} from '../../../domain/schemas/application/application.schema.ts';
import type {
    ApplicationTokenDTOData,
    ApplicationTokenRecord,
} from '../../../domain/schemas/application/application-token.schema.ts';
import type {
    RequestLogDTOData,
    RequestLogRecord,
} from '../../../domain/schemas/auditing/request.schema.ts';
import type {
    ResponseLogDTOData,
    ResponseLogRecord,
} from '../../../domain/schemas/auditing/response.schema.ts';
import type { FileDTOData, FileRecord } from '../../../domain/schemas/file/file.schema.ts';
import type {
    UploadSessionFileChunkDTOData,
    UploadSessionFileChunkRecord,
} from '../../../domain/schemas/upload-session/file-chunk.schema.ts';
import type {
    UploadSessionDTOData,
    UploadSessionRecord,
} from '../../../domain/schemas/upload-session/upload-session.schema.ts';
import type {
    WorkspaceDTOData,
    WorkspaceRecord,
} from '../../../domain/schemas/workspace/workspace.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';

export interface EntityMappersCradle {
    responseLogMapper: EntityMapper<ResponseLog, ResponseLogRecord, ResponseLogDTOData>;
    requestLogMapper: EntityMapper<RequestLog, RequestLogRecord, RequestLogDTOData>;
    applicationMapper: EntityMapper<Application, ApplicationRecord, ApplicationDTOData>;
    workspaceMapper: EntityMapper<Workspace, WorkspaceRecord, WorkspaceDTOData>;
    fileMapper: EntityMapper<File, FileRecord, FileDTOData>;
    uploadSessionMapper: EntityMapper<UploadSession, UploadSessionRecord, UploadSessionDTOData>;
    uploadSessionFileChunkMapper: EntityMapper<
        UpdateSessionFileChunk,
        UploadSessionFileChunkRecord,
        UploadSessionFileChunkDTOData
    >;
    applicationTokenMapper: EntityMapper<
        ApplicationToken,
        ApplicationTokenRecord,
        ApplicationTokenDTOData
    >;
}

declare module '@fastify/awilix' {
    interface Cradle extends EntityMappersCradle {}
}
