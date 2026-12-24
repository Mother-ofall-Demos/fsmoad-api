import type { Cradle } from '@fastify/awilix';
import { asFunction, type AwilixContainer, Lifetime } from 'awilix';

import { toApplicationDTO } from '../../application/dtos/application/application.dto.ts';
import { toApplicationTokenDTO } from '../../application/dtos/application-token/application-token.dto.ts';
import { toRequestLogDTO } from '../../application/dtos/auditing/request-log.dto.ts';
import { toResponseLogDTO } from '../../application/dtos/auditing/response-log.dto.ts';
import { toFileDTO } from '../../application/dtos/file/file.dto.ts';
import { toUploadSessionFileChunkDTO } from '../../application/dtos/upload-session/file-chunk.dto.ts';
import { toUploadSessionDTO } from '../../application/dtos/upload-session/upload-session.dto.ts';
import { toWorkspaceDTO } from '../../application/dtos/workspace/workspace.dto.ts';
import { createApplicationMapper } from '../../infrastructure/db/mappers/application.mapper.ts';
import { createApplicationTokenMapper } from '../../infrastructure/db/mappers/application-token.mapper.ts';
import { createFileMapper } from '../../infrastructure/db/mappers/file.mapper.ts';
import { createRequestLogMapper } from '../../infrastructure/db/mappers/request-log.mapper.ts';
import { createResponseLogMapper } from '../../infrastructure/db/mappers/response-log.mapper.ts';
import { createUploadSessionMapper } from '../../infrastructure/db/mappers/upload-session.mapper.ts';
import { createUploadSessionFileChunkMapper } from '../../infrastructure/db/mappers/upload-session-file-chunk.mapper.ts';
import { createWorkspaceMapper } from '../../infrastructure/db/mappers/workspace.mapper.ts';

export function registerEntityMappers(container: AwilixContainer<Cradle>): void {
    container.register({
        responseLogMapper: asFunction(
            ({ applicationMapper, workspaceMapper, fileMapper }: Cradle) =>
                createResponseLogMapper(
                    toResponseLogDTO,
                    applicationMapper,
                    workspaceMapper,
                    fileMapper
                ),
            { lifetime: Lifetime.SINGLETON }
        ),
        requestLogMapper: asFunction(
            ({ applicationMapper }: Cradle) =>
                createRequestLogMapper(toRequestLogDTO, applicationMapper),
            { lifetime: Lifetime.SINGLETON }
        ),
        applicationMapper: asFunction(() => createApplicationMapper(toApplicationDTO), {
            lifetime: Lifetime.SINGLETON,
        }),
        workspaceMapper: asFunction(() => createWorkspaceMapper(toWorkspaceDTO), {
            lifetime: Lifetime.SINGLETON,
        }),
        fileMapper: asFunction(
            ({ workspaceMapper }: Cradle) => createFileMapper(toFileDTO, workspaceMapper),
            { lifetime: Lifetime.SINGLETON }
        ),
        applicationTokenMapper: asFunction(
            ({ applicationMapper }: Cradle) =>
                createApplicationTokenMapper(toApplicationTokenDTO, applicationMapper),
            {
                lifetime: Lifetime.SINGLETON,
            }
        ),
        uploadSessionMapper: asFunction(
            ({ uploadSessionFileChunkMapper, workspaceMapper }: Cradle) =>
                createUploadSessionMapper(
                    toUploadSessionDTO,
                    uploadSessionFileChunkMapper,
                    workspaceMapper
                ),
            { lifetime: Lifetime.SINGLETON }
        ),
        uploadSessionFileChunkMapper: asFunction(
            () => createUploadSessionFileChunkMapper(toUploadSessionFileChunkDTO),
            { lifetime: Lifetime.SINGLETON }
        ),
    });
}
