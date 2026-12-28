import { UpdateSessionFileChunk } from '../../../src/domain/entities/upload-session/file-chunk.entity.ts';
import { UploadSession } from '../../../src/domain/entities/upload-session/session.entity.ts';
import type { Workspace } from '../../../src/domain/entities/workspace/workspace.entity.ts';
import type { UploadSessionFileChunkRecord } from '../../../src/domain/schemas/upload-session/file-chunk.schema.ts';
import type { UploadSessionRecord } from '../../../src/domain/schemas/upload-session/upload-session.schema.ts';
import { Id as ApplicationId } from '../../../src/domain/value-objects/application/id.vo.ts';
import { Metadata } from '../../../src/domain/value-objects/file/metadata.vo.ts';
import { SearchTerm } from '../../../src/domain/value-objects/file/search-term.vo.ts';
import { Id as ChunkId } from '../../../src/domain/value-objects/upload-session/chunk-id.vo.ts';
import { ChunkObjectId } from '../../../src/domain/value-objects/upload-session/chunk-object-id.vo.ts';
import { FileChunkStatus } from '../../../src/domain/value-objects/upload-session/chunk-status.vo.ts';
import { FilePublicationMetadata } from '../../../src/domain/value-objects/upload-session/file-publication-metadata.vo.ts';
import { InitialByte } from '../../../src/domain/value-objects/upload-session/initial-byte.vo.ts';
import { LastByte } from '../../../src/domain/value-objects/upload-session/last-byte.vo.ts';
import { PartSign } from '../../../src/domain/value-objects/upload-session/part-sign.vo.ts';
import { PartsOnDemand } from '../../../src/domain/value-objects/upload-session/parts-on-demand.vo.ts';
import { Id as SessionId } from '../../../src/domain/value-objects/upload-session/session-id.vo.ts';
import { UploadSessionStatus } from '../../../src/domain/value-objects/upload-session/session-status.vo.ts';
import { TotalCommittedOffset } from '../../../src/domain/value-objects/upload-session/total-committed-offset.vo.ts';
import { TotalSizeBytes } from '../../../src/domain/value-objects/upload-session/total-size-bytes.vo.ts';
import { Id as WorkspaceId } from '../../../src/domain/value-objects/workspace/id.vo.ts';
import { createFileContentProperties, createFileContentRecord } from './file-content.helper.ts';

const sessionId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

export function createUploadSessionRecord(
    overrides: Partial<UploadSessionRecord> = {}
): UploadSessionRecord {
    const content = createFileContentRecord(overrides);
    const { name, namespace, mimeType, extension } = createFileContentProperties(content);
    return {
        id: sessionId,
        applicationId: 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9',
        workspaceId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc89',
        ...content,
        totalSizeBytes: '9007199254740995',
        partsOnDemand: false,
        status: 'created',
        lastChunkUploadedId: null,
        createdAt: new Date('2026-11-10T10:00:00.000Z'),
        lastChunkUploadedAt: null,
        completedAt: null,
        filePublicationMetadata: null,
        expiresAt: new Date('2026-11-17T10:00:00.000Z'),
        searchTerm: SearchTerm.generate(name, namespace, mimeType, extension).value,
        ...overrides,
    };
}

type UploadSessionOverrides = Partial<UploadSessionRecord> & { workspace?: Workspace | null };

export function createUploadSessionProperties(
    { workspace = null, ...overrides }: UploadSessionOverrides = {},
    fileChunks: UpdateSessionFileChunk[] = []
): Parameters<typeof UploadSession.from>[0] {
    const record = createUploadSessionRecord(overrides);
    return {
        id: SessionId.from(record.id),
        applicationId: ApplicationId.from(record.applicationId),
        workspaceId: WorkspaceId.from(record.workspaceId),
        workspace,
        ...createFileContentProperties(record),
        totalSizeBytes: TotalSizeBytes.from(BigInt(record.totalSizeBytes)),
        partsOnDemand: PartsOnDemand.from(record.partsOnDemand ?? false),
        metadata: Metadata.from(JSON.stringify(record.metadata)),
        status: UploadSessionStatus.from(record.status),
        lastChunkUploadedId:
            record.lastChunkUploadedId === null ? null : ChunkId.from(record.lastChunkUploadedId),
        lastChunkUploaded:
            fileChunks.find((chunk) => chunk.id.value === record.lastChunkUploadedId) ?? null,
        createdAt: record.createdAt,
        lastChunkUploadedAt: record.lastChunkUploadedAt,
        completedAt: record.completedAt,
        filePublicationMetadata: FilePublicationMetadata.from(
            record.filePublicationMetadata ?? null
        ),
        expiresAt: record.expiresAt,
        searchTerm: SearchTerm.from(record.searchTerm),
        fileChunks,
    };
}

export function createUploadSessionFileChunkRecord(
    overrides: Partial<UploadSessionFileChunkRecord> = {}
): UploadSessionFileChunkRecord {
    const uploadId = overrides.uploadId ?? sessionId;
    return {
        id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc81',
        uploadId,
        partSign: 1,
        initialByte: '9007199254740993',
        lastByte: '9007199254740994',
        status: 'created',
        totalCommittedOffset: '0',
        objectId: `${uploadId}/upload-0000000001.part`,
        createdAt: new Date('2026-11-10T10:01:00.000Z'),
        completedAt: null,
        ...overrides,
    };
}

export function createUploadSessionFileChunkProperties(
    overrides: Partial<UploadSessionFileChunkRecord> = {}
): Parameters<typeof UpdateSessionFileChunk.from>[0] {
    const record = createUploadSessionFileChunkRecord(overrides);
    return {
        id: ChunkId.from(record.id),
        uploadId: SessionId.from(record.uploadId),
        partSign: PartSign.from(Number(record.partSign)),
        initialByte: InitialByte.from(BigInt(record.initialByte)),
        lastByte: LastByte.from(BigInt(record.lastByte)),
        status: FileChunkStatus.from(record.status),
        totalCommittedOffset: TotalCommittedOffset.from(BigInt(record.totalCommittedOffset)),
        objectId: ChunkObjectId.from(record.objectId),
        createdAt: record.createdAt,
        completedAt: record.completedAt,
    };
}

export function createUploadSession(
    overrides: UploadSessionOverrides = {},
    fileChunks: UpdateSessionFileChunk[] = []
): UploadSession {
    return UploadSession.from(createUploadSessionProperties(overrides, fileChunks));
}

export function createUploadSessionFileChunk(
    overrides: Partial<UploadSessionFileChunkRecord> = {}
): UpdateSessionFileChunk {
    return UpdateSessionFileChunk.from(createUploadSessionFileChunkProperties(overrides));
}
