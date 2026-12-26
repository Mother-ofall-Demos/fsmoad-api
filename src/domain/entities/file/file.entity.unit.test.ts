import { describe, expect, test, vi } from 'vitest';

import {
    createFile,
    createFileProperties,
} from '../../../../test/helpers/factories/file.helper.ts';
import { createWorkspace } from '../../../../test/helpers/factories/workspace.helper.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { FILE_STATUS } from '../../types/file/status.type.ts';
import { Id as ApplicationId } from '../../value-objects/application/id.vo.ts';
import { Checksum } from '../../value-objects/file/checksum.vo.ts';
import { Extension } from '../../value-objects/file/extension.vo.ts';
import { Id } from '../../value-objects/file/id.vo.ts';
import { Metadata } from '../../value-objects/file/metadata.vo.ts';
import { MimeType } from '../../value-objects/file/mime-type.vo.ts';
import { Name } from '../../value-objects/file/name.vo.ts';
import { Namespace } from '../../value-objects/file/namespace.vo.ts';
import { ObjectId } from '../../value-objects/file/object-id.vo.ts';
import { SizeBytes } from '../../value-objects/file/size-bytes.vo.ts';
import { Status } from '../../value-objects/file/status.vo.ts';
import { Id as WorkspaceId } from '../../value-objects/workspace/id.vo.ts';
import { File } from './file.entity.ts';

describe('File', () => {
    const fileId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const objectId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc89';
    const now = new Date('2026-11-10T10:00:00.000Z');
    const properties = {
        applicationId: ApplicationId.from('a6ad246a-b689-423f-a2f4-fb0f70c67ab9'),
        workspaceId: WorkspaceId.from('a6ad246a-b689-423f-a2f4-fb0f70c67aba'),
        name: Name.from('my-file'),
        namespace: Namespace.from('documents'),
        mimeType: MimeType.from('application/pdf'),
        extension: Extension.from('pdf'),
        checksum: Checksum.from('a'.repeat(64)),
        metadata: Metadata.from('{"owner":"alice"}'),
        sizeBytes: SizeBytes.from(1024n),
    };

    test('creates a pending file with generated identities and initial lifecycle values', () => {
        // ARRANGE
        const generate = vi.fn(() => fileId.toUpperCase());
        const generateObjectId = vi.fn(() => objectId);
        const clock = vi.fn(() => now);
        // ACT
        const file = File.create(properties, {
            idGenerator: { generate },
            fileNameGenerator: { generateObjectId },
            utcDateService: { now: clock },
        });

        // ASSERT
        expect(file.id).toBeInstanceOf(Id);
        expect(file).toMatchObject({
            ...properties,
            id: {
                value: fileId,
            },
            objectId: {
                value: objectId,
            },
            workspace: null,
            searchTerm: {
                value: 'my-file documents application/pdf pdf',
            },
            status: {
                value: FILE_STATUS.PENDING,
            },
            rowVersion: {
                value: 1n,
            },
            createdAt: now,
            updatedAt: now,
            deletedAt: null,
            retentionUntil: null,
            purgedAt: null,
        });
    });

    test('uses explicitly supplied identities and status', () => {
        // ARRANGE
        const status = Status.from(FILE_STATUS.READY);
        const id = Id.from(fileId);
        const storageId = ObjectId.from(objectId);
        const generate = vi.fn();
        const generateObjectId = vi.fn();
        // ACT
        const file = File.create(
            { ...properties, status, id, objectId: storageId },
            {
                idGenerator: { generate },
                fileNameGenerator: { generateObjectId },
                utcDateService: { now: () => now },
            }
        );
        // ASSERT
        expect(file).toMatchObject({
            status,
            id,
            objectId: storageId,
        });
    });

    test('rehydrates persisted properties and the loaded workspace', () => {
        // ARRANGE
        const persisted = createFileProperties({
            workspaceId: properties.workspaceId.value,
            name: 'my-file',
            metadata: '{"owner":"alice"}',
            sizeBytes: 1024n,
            status: FILE_STATUS.DELETED,
            rowVersion: 4n,
            updatedAt: new Date('2026-11-11T10:00:00.000Z'),
            deletedAt: new Date('2026-11-12T10:00:00.000Z'),
            retentionUntil: new Date('2026-12-12T10:00:00.000Z'),
            purgedAt: new Date('2026-12-13T10:00:00.000Z'),
            workspace: createWorkspace({
                id: properties.workspaceId.value,
                applicationId: properties.applicationId.value,
            }),
        });
        // ACT
        const file = File.from(persisted);
        // ASSERT
        expect(file).toMatchObject(persisted);
    });

    test('rejects an invalid generated file ID', () => {
        // ARRANGE
        const generateObjectId = vi.fn(() => objectId);
        // ACT
        const act = File.create.bind(File, properties, {
            idGenerator: { generate: () => 'invalid' },
            fileNameGenerator: { generateObjectId },
            utcDateService: { now: () => now },
        });

        // ASSERT
        expect(act).toThrow(DomainError);
    });

    test('isAvailable returns true if the application status is READY', () => {
        // ARRANGE
        const file = createFile({ status: FILE_STATUS.READY });
        // ACT
        const actual = file.isAvailable();

        // ASSERT
        expect(actual).toBe(true);
    });

    test.each([
        FILE_STATUS.DELETED,
        FILE_STATUS.FAILED,
        FILE_STATUS.PENDING,
        FILE_STATUS.PROCESSING,
    ])('isAvailable returns false if the application status is %s', (status) => {
        // ARRANGE
        const file = createFile({ status });
        // ACT
        const actual = file.isAvailable();

        // ASSERT
        expect(actual).toBe(false);
    });

    describe('isSoftDeleted', () => {
        const deletedFile = {
            status: FILE_STATUS.DELETED,
            deletedAt: new Date('2026-11-12T10:00:00.000Z'),
            retentionUntil: new Date('2026-11-19T10:00:00.000Z'),
            purgedAt: null,
        };
        const utcDateService = { now: () => new Date(deletedFile.retentionUntil.getTime() - 1) };

        test('returns true just before the retention deadline', () => {
            // ARRANGE
            // ACT
            const actual = createFile(deletedFile).isSoftDeleted(utcDateService);

            // ASSERT
            expect(actual).toBe(true);
        });

        test.each([
            FILE_STATUS.READY,
            FILE_STATUS.FAILED,
            FILE_STATUS.PENDING,
            FILE_STATUS.PROCESSING,
        ])('returns false for a %s file even when deletion timestamps are present', (status) => {
            // ARRANGE
            // ACT
            const actual = createFile({ ...deletedFile, status }).isSoftDeleted(utcDateService);

            // ASSERT
            expect(actual).toBe(false);
        });

        test.each([
            { reason: 'no deletion timestamp', overrides: { deletedAt: null } },
            { reason: 'no retention deadline', overrides: { retentionUntil: null } },
            {
                reason: 'a purge timestamp',
                overrides: { purgedAt: new Date('2026-11-20T10:00:00.000Z') },
            },
        ])('returns false for a deleted file with $reason', ({ overrides }) => {
            // ARRANGE
            // ACT
            const actual = createFile({ ...deletedFile, ...overrides }).isSoftDeleted(
                utcDateService
            );

            // ASSERT
            expect(actual).toBe(false);
        });

        test.each([
            { when: 'at', now: deletedFile.retentionUntil },
            { when: 'after', now: new Date(deletedFile.retentionUntil.getTime() + 1) },
        ])('returns false $when the retention deadline', ({ now }) => {
            // ARRANGE
            // ACT
            const actual = createFile(deletedFile).isSoftDeleted({ now: () => now });

            // ASSERT
            expect(actual).toBe(false);
        });
    });

    describe('isPurged', () => {
        const purgedAt = new Date('2026-11-20T10:00:00.000Z');

        test('returns true for a deleted file with a purge timestamp', () => {
            // ARRANGE
            // ACT
            const actual = createFile({ status: FILE_STATUS.DELETED, purgedAt }).isPurged();

            // ASSERT
            expect(actual).toBe(true);
        });

        test('returns false for a deleted file without a purge timestamp', () => {
            // ARRANGE
            // ACT
            const actual = createFile({ status: FILE_STATUS.DELETED, purgedAt: null }).isPurged();

            // ASSERT
            expect(actual).toBe(false);
        });

        test.each([
            FILE_STATUS.READY,
            FILE_STATUS.FAILED,
            FILE_STATUS.PENDING,
            FILE_STATUS.PROCESSING,
        ])('returns false for a %s file even when a purge timestamp is present', (status) => {
            // ARRANGE
            // ACT
            const actual = createFile({ status, purgedAt }).isPurged();

            // ASSERT
            expect(actual).toBe(false);
        });
    });

    describe('updateDetails', () => {
        const updatedAt = new Date('2026-11-15T10:00:00.000Z');
        const utcDateService = { now: () => updatedAt };

        test('updates all details while preserving file identity and content attributes', () => {
            // ARRANGE
            // ACT
            const file = createFile();
            const { id, applicationId, workspaceId, mimeType, checksum, sizeBytes, extension } =
                file;
            const details = {
                name: Name.from('quarterly-report'),
                namespace: Namespace.from('reports'),
                metadata: Metadata.from('{"reviewed":true}'),
            };

            file.updateDetails(details, { utcDateService });

            // ASSERT
            expect(file).toMatchObject({
                ...details,
                id,
                applicationId,
                workspaceId,
                mimeType,
                checksum,
                sizeBytes,
                extension,
                updatedAt,
            });
            expect(file.searchTerm.value).toBe('quarterly-report reports application/pdf pdf');
        });

        test('refreshes the search term for a namespace-only update', () => {
            // ARRANGE
            // ACT
            const file = createFile();
            const { name, metadata } = file;
            const namespace = Namespace.from('archive');

            file.updateDetails({ namespace }, { utcDateService });

            // ASSERT
            expect(file).toMatchObject({ name, namespace, metadata, updatedAt });
            expect(file.searchTerm.value).toBe('example-file archive application/pdf pdf');
        });

        test('clears metadata while preserving the name, namespace, and search term', () => {
            // ARRANGE
            // ACT
            const file = createFile();
            const { name, namespace, searchTerm } = file;

            file.updateDetails({ metadata: Metadata.from('{}') }, { utcDateService });

            // ASSERT
            expect({
                name: file.name,
                namespace: file.namespace,
                metadata: file.metadata.value,
                searchTerm: file.searchTerm,
                updatedAt: file.updatedAt,
            }).toEqual({
                name,
                namespace,
                metadata: {},
                searchTerm,
                updatedAt,
            });
        });
    });

    test('changes the workspace ID and updatedAt timestamp', () => {
        // ARRANGE
        const file = createFile();
        const newWorkspaceIdValue = crypto.randomUUID();
        const newWorkspaceId = WorkspaceId.from(newWorkspaceIdValue);
        const newNow = new Date('2026-11-15T10:00:00.000Z');
        // ACT
        file.changeWorkspace(newWorkspaceId, { utcDateService: { now: () => newNow } });
        // ASSERT
        expect(file).toMatchObject({
            workspaceId: newWorkspaceId,
            updatedAt: newNow,
        });
    });
});
