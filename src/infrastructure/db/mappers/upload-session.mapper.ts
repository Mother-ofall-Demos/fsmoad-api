import type { UpdateSessionFileChunk } from '../../../domain/entities/upload-session/file-chunk.entity.ts';
import { UploadSession } from '../../../domain/entities/upload-session/session.entity.ts';
import type { Workspace } from '../../../domain/entities/workspace/workspace.entity.ts';
import {
    type UploadSessionFileChunkRecord,
    UploadSessionFileChunkSchema,
} from '../../../domain/schemas/upload-session/file-chunk.schema.ts';
import {
    type UploadSessionDTOData,
    type UploadSessionRecord,
    UploadSessionSchema,
} from '../../../domain/schemas/upload-session/upload-session.schema.ts';
import {
    type WorkspaceRecord,
    WorkspaceSchema,
} from '../../../domain/schemas/workspace/workspace.schema.ts';
import type { EntityMapper } from '../../../domain/shared/entity.mapper.ts';
import { Id as ApplicationId } from '../../../domain/value-objects/application/id.vo.ts';
import { Extension } from '../../../domain/value-objects/file/extension.vo.ts';
import { Metadata } from '../../../domain/value-objects/file/metadata.vo.ts';
import { MimeType } from '../../../domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../domain/value-objects/file/namespace.vo.ts';
import { SearchTerm } from '../../../domain/value-objects/file/search-term.vo.ts';
import { Id as ChunkId } from '../../../domain/value-objects/upload-session/chunk-id.vo.ts';
import { FilePublicationMetadata } from '../../../domain/value-objects/upload-session/file-publication-metadata.vo.ts';
import { PartsOnDemand } from '../../../domain/value-objects/upload-session/parts-on-demand.vo.ts';
import { Id as SessionId } from '../../../domain/value-objects/upload-session/session-id.vo.ts';
import { UploadSessionStatus } from '../../../domain/value-objects/upload-session/session-status.vo.ts';
import { TotalSizeBytes } from '../../../domain/value-objects/upload-session/total-size-bytes.vo.ts';
import { Id as WorkspaceId } from '../../../domain/value-objects/workspace/id.vo.ts';

const UploadSessionWithRelationsSchema = UploadSessionSchema.extend({
    workspace: WorkspaceSchema.nullish(),
    fileChunks: UploadSessionFileChunkSchema.array().default([]),
})
    .refine(
        ({ applicationId, workspaceId, workspace }) =>
            workspace == null ||
            (workspace.id === workspaceId && workspace.applicationId === applicationId),
        {
            message: 'Upload session belongs to a different application or workspace',
            path: ['workspace'],
        }
    )
    .refine(({ id, fileChunks }) => fileChunks.every((chunk) => chunk.uploadId === id), {
        message: 'File chunk belongs to a different upload session',
        path: ['fileChunks'],
    });

export function createUploadSessionMapper(
    toDTO: (session: UploadSession) => UploadSessionDTOData,
    fileChunkMapper: EntityMapper<UpdateSessionFileChunk, UploadSessionFileChunkRecord>,
    workspaceMapper: EntityMapper<Workspace, WorkspaceRecord>
): EntityMapper<UploadSession, UploadSessionRecord, UploadSessionDTOData> {
    return {
        toDomain(record) {
            const parsed = UploadSessionWithRelationsSchema.parse(record);
            const fileChunks = parsed.fileChunks.map((chunk) => fileChunkMapper.toDomain(chunk));
            const lastChunkUploaded =
                fileChunks.find((chunk) => chunk.id.value === parsed.lastChunkUploadedId) ?? null;

            return UploadSession.from({
                id: SessionId.from(parsed.id),
                applicationId: ApplicationId.from(parsed.applicationId),
                workspaceId: WorkspaceId.from(parsed.workspaceId),
                workspace:
                    parsed.workspace == null ? null : workspaceMapper.toDomain(parsed.workspace),
                name: Name.from(parsed.name),
                namespace: Namespace.from(parsed.namespace),
                mimeType: MimeType.from(parsed.mimeType),
                extension: Extension.from(parsed.extension),
                totalSizeBytes: TotalSizeBytes.from(parsed.totalSizeBytes),
                partsOnDemand: PartsOnDemand.from(parsed.partsOnDemand),
                metadata: Metadata.from(JSON.stringify(parsed.metadata)),
                status: UploadSessionStatus.from(parsed.status),
                lastChunkUploadedId:
                    parsed.lastChunkUploadedId === null
                        ? null
                        : ChunkId.from(parsed.lastChunkUploadedId),
                lastChunkUploaded,
                createdAt: new Date(parsed.createdAt),
                lastChunkUploadedAt:
                    parsed.lastChunkUploadedAt === null
                        ? null
                        : new Date(parsed.lastChunkUploadedAt),
                completedAt: parsed.completedAt === null ? null : new Date(parsed.completedAt),
                filePublicationMetadata: FilePublicationMetadata.from(
                    parsed.filePublicationMetadata ?? null
                ),
                expiresAt: new Date(parsed.expiresAt),
                searchTerm: SearchTerm.from(parsed.searchTerm),
                fileChunks,
            });
        },
        toPersistence(session) {
            const record = UploadSessionSchema.parse({
                id: session.id.value,
                applicationId: session.applicationId.value,
                workspaceId: session.workspaceId.value,
                name: session.name.value,
                namespace: session.namespace.value,
                mimeType: session.mimeType.value,
                extension: session.extension.value,
                totalSizeBytes: session.totalSizeBytes.value,
                partsOnDemand: session.partsOnDemand.value,
                metadata: session.metadata.value,
                status: session.status.value,
                lastChunkUploadedId: session.lastChunkUploadedId?.value ?? null,
                createdAt: session.createdAt,
                lastChunkUploadedAt: session.lastChunkUploadedAt,
                completedAt: session.completedAt,
                filePublicationMetadata: session.filePublicationMetadata.value,
                expiresAt: session.expiresAt,
                searchTerm: session.searchTerm.value,
            });
            return { ...record, totalSizeBytes: record.totalSizeBytes.toString() };
        },
        toDTO,
    };
}
