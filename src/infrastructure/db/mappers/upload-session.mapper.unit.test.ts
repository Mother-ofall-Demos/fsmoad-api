import { describe, expect, test } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionRecord,
} from '../../../../test/helpers/factories/upload-session.helper.ts';
import {
    createWorkspace,
    createWorkspaceRecord,
} from '../../../../test/helpers/factories/workspace.helper.ts';
import { toUploadSessionFileChunkDTO } from '../../../application/dtos/upload-session/file-chunk.dto.ts';
import { toUploadSessionDTO } from '../../../application/dtos/upload-session/upload-session.dto.ts';
import { toWorkspaceDTO } from '../../../application/dtos/workspace/workspace.dto.ts';
import { FilePublicationMetadata } from '../../../domain/value-objects/upload-session/file-publication-metadata.vo.ts';
import { PartsOnDemand } from '../../../domain/value-objects/upload-session/parts-on-demand.vo.ts';
import { createUploadSessionMapper } from './upload-session.mapper.ts';
import { createUploadSessionFileChunkMapper } from './upload-session-file-chunk.mapper.ts';
import { createWorkspaceMapper } from './workspace.mapper.ts';

describe('upload session mapper', () => {
    const toDTO = toUploadSessionDTO;
    const chunkMapper = createUploadSessionFileChunkMapper(toUploadSessionFileChunkDTO);
    const mapper = createUploadSessionMapper(
        toDTO,
        chunkMapper,
        createWorkspaceMapper(toWorkspaceDTO)
    );

    test('round trips a session with no chunks and exact total bytes', () => {
        // ARRANGE
        const session = createUploadSession();
        // ACT
        const record = mapper.toPersistence(session);
        // ASSERT
        expect(record).toEqual(createUploadSessionRecord());
        expect(record.searchTerm).toBe('example-file documents application/pdf pdf');
        expect(mapper.toDomain(record)).toEqual(session);
        expect(mapper.toDomain({ ...record, filePublicationMetadata: undefined })).toEqual(session);
        expect(mapper.toDTO(session)).toEqual(toUploadSessionDTO(session));
    });

    test('round trips the on-demand flag as a boolean and defaults missing flags to false', () => {
        // ARRANGE
        const record = createUploadSessionRecord({ partsOnDemand: true });

        // ACT
        const session = mapper.toDomain(record);
        const legacy = mapper.toDomain({ ...record, partsOnDemand: undefined });

        // ASSERT
        expect(session.partsOnDemand).toBeInstanceOf(PartsOnDemand);
        expect(session.partsOnDemand.value).toBe(true);
        expect(mapper.toPersistence(session)).toEqual(record);
        expect(legacy.partsOnDemand.value).toBe(false);
        expect(mapper.toDTO(session)).not.toHaveProperty('partsOnDemand');
    });

    test('hydrates the stored search term and rejects an empty value', () => {
        // ARRANGE
        const record = createUploadSessionRecord({ searchTerm: 'stored search term' });
        // ACT
        const session = mapper.toDomain(record);

        // ASSERT
        expect(session.searchTerm.value).toBe('stored search term');
        expect(mapper.toPersistence(session)).toEqual(record);
        expect(() => mapper.toDomain({ ...record, searchTerm: '' })).toThrow();
    });

    test('round trips file publication evidence without exposing it through the DTO', () => {
        // ARRANGE
        const record = createUploadSessionRecord({ status: 'committing' });
        record.filePublicationMetadata = {
            fileId: record.workspaceId,
            objectId: record.id,
            checksum: 'a'.repeat(64),
        };
        // ACT
        const session = mapper.toDomain(record);
        // ASSERT
        expect(session.filePublicationMetadata).toBeInstanceOf(FilePublicationMetadata);
        expect(session.filePublicationMetadata.value).toEqual(record.filePublicationMetadata);
        expect(mapper.toPersistence(session)).toEqual(record);
        expect(toUploadSessionDTO(session)).not.toHaveProperty('filePublicationMetadata');
    });

    test('hydrates the joined workspace and persists only its ID', () => {
        // ARRANGE
        const record = createUploadSessionRecord();
        const workspace = createWorkspaceRecord({
            id: record.workspaceId,
            applicationId: record.applicationId,
        });
        const joined = { ...record, workspace };

        // ACT
        const loaded = mapper.toDomain(joined);
        // ASSERT
        expect(loaded).toEqual(
            createUploadSession({ ...record, workspace: createWorkspace(workspace) })
        );
        expect(mapper.toPersistence(loaded)).toEqual(record);
    });

    test.each(['id', 'applicationId'] as const)(
        'rejects a joined workspace with a mismatched %s',
        (field) => {
            // ARRANGE
            const record = createUploadSessionRecord();
            const workspace = createWorkspaceRecord({
                id: record.workspaceId,
                applicationId: record.applicationId,
                [field]: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc83',
            });
            const joined = { ...record, workspace };

            // ACT
            const act = mapper.toDomain.bind(mapper, joined);

            // ASSERT
            expect(act).toThrow('Upload session belongs to a different application or workspace');
        }
    );

    test('loads the ordered chunks and resolves the last chunk by its ID', () => {
        // ARRANGE
        const firstChunk = createUploadSessionFileChunk();
        const lastChunkUploadedAt = new Date('2026-11-10T10:03:00.000Z');
        const lastChunk = createUploadSessionFileChunk({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc82',
            partSign: 2,
            initialByte: 0n,
            lastByte: 1n,
            objectId: `${firstChunk.uploadId.value}/upload-0000000002.part`,
            status: 'completed',
            completedAt: lastChunkUploadedAt,
        });
        const progress = {
            lastChunkUploadedId: lastChunk.id.value,
            lastChunkUploadedAt,
            completedAt: new Date('2026-11-10T10:04:00.000Z'),
            status: 'completed' as const,
        };
        const session = createUploadSession(progress, [firstChunk, lastChunk]);
        // ACT
        const record = mapper.toPersistence(session);
        // ASSERT
        expect(record).toEqual(createUploadSessionRecord(progress));
        expect(mapper.toDomain(record).lastChunkUploaded).toBeNull();

        const joined = {
            ...record,
            fileChunks: [firstChunk, lastChunk].map((chunk) => chunkMapper.toPersistence(chunk)),
        };
        const loaded = mapper.toDomain(joined);
        expect(loaded).toEqual(session);
        expect(loaded.lastChunkUploaded).toBe(loaded.fileChunks[1]);
    });

    test('rejects a joined chunk owned by a different session', () => {
        // ARRANGE
        const joined = {
            ...createUploadSessionRecord(),
            fileChunks: [
                chunkMapper.toPersistence(
                    createUploadSessionFileChunk({
                        uploadId: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc83',
                    })
                ),
            ],
        };
        // ACT
        const act = mapper.toDomain.bind(mapper, joined);

        // ASSERT
        expect(act).toThrow('File chunk belongs to a different upload session');
    });
});
