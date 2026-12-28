import { describe, expect, test, vi } from 'vitest';

import {
    createUploadSession,
    createUploadSessionFileChunk,
    createUploadSessionProperties,
} from '../../../../test/helpers/factories/upload-session.helper.ts';
import { createWorkspace } from '../../../../test/helpers/factories/workspace.helper.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../types/upload-session/file-chunk-status.types.ts';
import { UPLOAD_SESSION_STATUS } from '../../types/upload-session/session-status.types.ts';
import { Id as ApplicationId } from '../../value-objects/application/id.vo.ts';
import { Extension } from '../../value-objects/file/extension.vo.ts';
import { Metadata } from '../../value-objects/file/metadata.vo.ts';
import { MimeType } from '../../value-objects/file/mime-type.vo.ts';
import { Name } from '../../value-objects/file/name.vo.ts';
import { Namespace } from '../../value-objects/file/namespace.vo.ts';
import { SearchTerm } from '../../value-objects/file/search-term.vo.ts';
import { Id as ChunkId } from '../../value-objects/upload-session/chunk-id.vo.ts';
import { FilePublicationMetadata } from '../../value-objects/upload-session/file-publication-metadata.vo.ts';
import { Id as SessionId } from '../../value-objects/upload-session/session-id.vo.ts';
import { UploadSessionStatus } from '../../value-objects/upload-session/session-status.vo.ts';
import { TotalSizeBytes } from '../../value-objects/upload-session/total-size-bytes.vo.ts';
import { Id as WorkspaceId } from '../../value-objects/workspace/id.vo.ts';
import { UploadSession } from './session.entity.ts';

describe('UploadSession', () => {
    const sessionId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const lastChunkUploadedId = ChunkId.from('c4a5d97b-7b50-46df-9889-c8f5fc17cc89');
    const createdAt = new Date('2026-11-10T10:00:00.000Z');
    const properties = {
        applicationId: ApplicationId.from('a6ad246a-b689-423f-a2f4-fb0f70c67ab9'),
        workspaceId: WorkspaceId.from('a6ad246a-b689-423f-a2f4-fb0f70c67aba'),
        name: Name.from('my-file'),
        namespace: Namespace.from('documents'),
        mimeType: MimeType.from('application/pdf'),
        extension: Extension.from('pdf'),
        totalSizeBytes: TotalSizeBytes.from(1024n),
        metadata: Metadata.from('{"owner":"alice"}'),
        status: UploadSessionStatus.from(UPLOAD_SESSION_STATUS.CREATED),
        fileChunks: [],
    };
    const lastChunkUploadedAt = new Date('2026-11-10T10:01:00.000Z');
    const lastChunkUploaded = createUploadSessionFileChunk({
        id: lastChunkUploadedId.value,
        uploadId: sessionId,
        partSign: 1,
        initialByte: '0',
        lastByte: '1023',
        status: UPLOAD_SESSION_CHUNK_STATUS.COMPLETED,
        totalCommittedOffset: '1024',
        createdAt: new Date('2026-11-10T10:00:30.000Z'),
        completedAt: lastChunkUploadedAt,
    });
    const persisted = {
        id: sessionId,
        applicationId: properties.applicationId.value,
        workspaceId: properties.workspaceId.value,
        name: 'my-file',
        totalSizeBytes: '1024',
        metadata: { owner: 'alice' },
        workspace: createWorkspace({
            id: properties.workspaceId.value,
            applicationId: properties.applicationId.value,
        }),
        status: UPLOAD_SESSION_STATUS.COMPLETED,
        lastChunkUploadedId: lastChunkUploadedId.value,
        createdAt,
        lastChunkUploadedAt,
        completedAt: new Date('2026-11-10T10:02:00.000Z'),
        expiresAt: new Date('2026-11-16T10:00:00.000Z'),
    };

    test('records uploaded part progress without completing the session', () => {
        // ARRANGE
        const upload = createUploadSession({ id: sessionId, totalSizeBytes: '1024' });

        // ACT
        upload.recordChunkUpload(lastChunkUploaded, { now: () => lastChunkUploadedAt });

        // ASSERT
        expect(upload).toMatchObject({
            status: {
                value: UPLOAD_SESSION_STATUS.UPLOADING,
            },
            lastChunkUploadedId: lastChunkUploaded.id,
            lastChunkUploaded,
            lastChunkUploadedAt,
            completedAt: null,
        });
    });

    test('rejects progress from a different session', () => {
        // ARRANGE
        const upload = createUploadSession({ id: properties.applicationId.value });

        // ACT
        const act = upload.recordChunkUpload.bind(upload, lastChunkUploaded, {
            now: () => lastChunkUploadedAt,
        });

        // ASSERT
        expect(act).toThrow(DomainError);
        expect(upload).toMatchObject({
            lastChunkUploadedId: null,
            status: {
                value: UPLOAD_SESSION_STATUS.CREATED,
            },
        });
    });

    test('keeps the release evidence when a session completes', () => {
        // ARRANGE
        const upload = createUploadSession(
            { ...persisted, status: UPLOAD_SESSION_STATUS.CREATED, completedAt: null },
            [lastChunkUploaded]
        );
        // ACT
        const filePublicationMetadata = FilePublicationMetadata.from({
            fileId: sessionId,
            objectId: lastChunkUploadedId.value,
            checksum: 'a'.repeat(64),
        });
        // ASSERT
        expect(upload.filePublicationMetadata.value).toBeNull();
        expect(upload.isCompleted()).toBe(false);

        upload.beginCompletion(filePublicationMetadata);
        expect(upload).toMatchObject({
            status: {
                value: UPLOAD_SESSION_STATUS.COMMITTING,
            },
            completedAt: null,
        });

        expect(upload.isCompleted()).toBe(false);

        upload.complete({ now: () => lastChunkUploadedAt });
        expect(upload).toMatchObject({
            status: {
                value: UPLOAD_SESSION_STATUS.COMPLETED,
            },
            completedAt: lastChunkUploadedAt,
            filePublicationMetadata,
        });

        expect(upload.isCompleted()).toBe(true);
    });

    test('creates a session with default lifecycle values and a seven-day expiry', () => {
        // ARRANGE
        const generate = vi.fn(() => sessionId.toUpperCase());
        const now = vi.fn(() => createdAt);
        // ACT
        const session = UploadSession.create(
            { ...properties, lastChunkUploadedId },
            {
                idGenerator: { generate },
                utcDateService: { now },
            }
        );

        // ASSERT
        expect(session.id).toBeInstanceOf(SessionId);
        expect(session.partsOnDemand.value).toBe(false);
        expect(session).toMatchObject({
            id: {
                value: sessionId,
            },
            searchTerm: {
                value: 'my-file documents application/pdf pdf',
            },
            filePublicationMetadata: {
                value: null,
            },
        });

        expect(session).toMatchObject({
            ...properties,
            workspace: null,
            lastChunkUploadedId,
            lastChunkUploaded: null,
            createdAt,
            lastChunkUploadedAt: null,
            completedAt: null,
            expiresAt: new Date('2026-11-17T10:00:00.000Z'),
        });
    });

    test('rehydrates persisted properties, the workspace, and loaded chunks', () => {
        // ARRANGE
        const properties = createUploadSessionProperties(persisted, [lastChunkUploaded]);
        // ACT
        const session = UploadSession.from(properties);

        // ASSERT
        expect(session).toMatchObject(properties);
        expect(session.workspace).toBe(persisted.workspace);
    });

    test('creates a session before any chunks have been recorded', () => {
        // ARRANGE
        // ACT
        const session = UploadSession.create(properties, {
            idGenerator: { generate: () => sessionId },
            utcDateService: { now: () => createdAt },
        });

        // ASSERT
        expect(session).toMatchObject({
            lastChunkUploadedId: null,
            lastChunkUploaded: null,
            fileChunks: [],
        });
    });

    test('returns a copy of the loaded chunk array', () => {
        // ARRANGE
        const session = createUploadSession(persisted, [lastChunkUploaded]);
        const chunks = session.fileChunks;

        // ACT
        const actual = chunks.pop();

        // ASSERT
        expect(actual).toBe(lastChunkUploaded);
        expect(session.fileChunks).toEqual([lastChunkUploaded]);
    });

    test('aborts a session while preserving its file properties and uploaded progress', () => {
        // ARRANGE
        const properties = {
            ...persisted,
            status: UPLOAD_SESSION_STATUS.UPLOADING,
            completedAt: null,
        };
        // ACT
        const session = createUploadSession(properties, [lastChunkUploaded]);

        session.abort();

        // ASSERT
        expect(session).toMatchObject({
            ...createUploadSessionProperties(properties, [lastChunkUploaded]),
            status: UploadSessionStatus.from(UPLOAD_SESSION_STATUS.ABORTED),
        });
    });

    test('renames a session while preserving its lifecycle and loaded chunks', () => {
        // ARRANGE
        // ACT
        const session = createUploadSession(persisted, [lastChunkUploaded]);
        const id = session.id;
        const name = Name.from('renamed-file-0123');

        session.updateDetails({ name });

        // ASSERT
        expect(session).toMatchObject({
            ...createUploadSessionProperties(persisted, [lastChunkUploaded]),
            name,
            searchTerm: SearchTerm.from('renamed-file-0123 documents application/pdf pdf'),
        });
        expect(session.id).toBe(id);
        expect(session.fileChunks[0]).toBe(lastChunkUploaded);
    });

    describe('isCompleted', () => {
        test.each([
            [UPLOAD_SESSION_STATUS.CREATED, false],
            [UPLOAD_SESSION_STATUS.UPLOADING, false],
            [UPLOAD_SESSION_STATUS.COMMITTING, false],
            [UPLOAD_SESSION_STATUS.COMPLETED, true],
            [UPLOAD_SESSION_STATUS.ABORTED, false],
            [UPLOAD_SESSION_STATUS.EXPIRED, false],
            [UPLOAD_SESSION_STATUS.FAILED, false],
        ] as const)('reports completion for %s as %s', (status, expected) => {
            // ARRANGE
            const session = createUploadSession({ ...persisted, status }, [lastChunkUploaded]);

            // ACT
            const actual = session.isCompleted();

            // ASSERT
            expect(actual).toBe(expected);
        });
    });

    describe('assignFileChunks', () => {
        const nextChunk = createUploadSessionFileChunk({
            uploadId: sessionId,
            partSign: 2,
            initialByte: '1024',
            lastByte: '2047',
            objectId: `${sessionId}/upload-0000000002.part`,
        });
        const sessionProperties = {
            ...persisted,
            totalSizeBytes: '2048',
        };

        test('assigns multiple chunks in order to an empty session', () => {
            // ARRANGE
            const session = createUploadSession(sessionProperties);
            const chunks = [lastChunkUploaded, nextChunk];

            // ACT
            session.assignFileChunks(chunks);

            // ASSERT
            expect(session.fileChunks).toEqual([lastChunkUploaded, nextChunk]);

            chunks.pop();
            expect(session.fileChunks).toEqual([lastChunkUploaded, nextChunk]);
        });

        test('appends chunks while preserving existing chunks', () => {
            // ARRANGE
            const session = createUploadSession(sessionProperties, [lastChunkUploaded]);

            // ACT
            session.assignFileChunks([nextChunk]);

            // ASSERT
            expect(session.fileChunks).toEqual([lastChunkUploaded, nextChunk]);
        });

        test('preserves existing chunks when assigning an empty array', () => {
            // ARRANGE
            const session = createUploadSession(sessionProperties, [lastChunkUploaded]);

            // ACT
            session.assignFileChunks([]);

            // ASSERT
            expect(session.fileChunks).toEqual([lastChunkUploaded]);
        });
    });

    test('rejects an invalid generated session ID', () => {
        // ARRANGE
        // ACT
        const act = UploadSession.create.bind(UploadSession, properties, {
            idGenerator: { generate: () => 'invalid' },
            utcDateService: { now: () => createdAt },
        });

        // ASSERT
        expect(act).toThrow(DomainError);
    });
});
