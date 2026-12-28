import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    createSimpleUploadData,
    createUploadSimpleFileFixture,
    fileId,
} from '../../../../../test/helpers/fixtures/files/upload-simple-file.helper.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { UsedBytes } from '../../../../domain/value-objects/application/used-bytes.vo.ts';
import { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../responses/applications.responses.ts';
import { FILE_NAME_ALREADY_EXISTS } from '../../../responses/files.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import type { UploadSimpleFileCommand } from './upload-simple-file.command.ts';
import { UNSUPPORTED_FILE_TYPE } from './upload-simple-file.result.ts';

describe('UploadSimpleFileHandler', () => {
    const { application, workspace } = createSimpleUploadData();
    const objectName = expect.stringMatching(new RegExp(`^[a-f0-9-]{36}_${fileId}$`));
    const fixture = {
        applicationId: application.id.value,
        workspaceId: workspace.id.value,
        name: 'upload',
        namespace: 'documents',
        buffer: Buffer.from('payload'),
    };
    const command = {
        ...fixture,
        contentType: 'application/octet-stream',
        mimeType: 'TEXT/PLAIN',
    } satisfies UploadSimpleFileCommand;

    test.each([undefined, true])(
        'cleans up the uploaded object after an unresolved name conflict (autoConfigName=%s)',
        async (autoConfigName) => {
            // ARRANGE
            const {
                handler,
                applicationsRepository,
                filesRepository,
                storageHandlerService,
                events,
            } = createUploadSimpleFileFixture();
            filesRepository.insert.mockRejectedValue(new FileNameAlreadyExistsError());

            // ACT
            const actual = await handler.execute({ ...command, autoConfigName });

            // ASSERT
            expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
            expect(filesRepository.insert).toHaveBeenCalledTimes(autoConfigName ? 101 : 1);
            expect(storageHandlerService.write).toHaveBeenCalledExactlyOnceWith(
                command.buffer,
                objectName,
                'objects'
            );
            expect(storageHandlerService.remove).toHaveBeenCalledExactlyOnceWith(
                objectName,
                'objects'
            );
            expect(applicationsRepository.updateUsedBytes).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('publishes the generated object and commits the row and usage together', async () => {
        // ARRANGE
        const {
            handler,
            applicationsRepository,
            filesRepository,
            storageHandlerService,
            storageLock,
            events,
        } = createUploadSimpleFileFixture();

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result).toMatchObject({
            ok: true,
            value: {
                id: fileId,
                mimeType: 'text/plain',
                extension: 'txt',
                status: 'READY',
                workspace: null,
            },
        });
        expect(storageHandlerService.write).toHaveBeenCalledExactlyOnceWith(
            command.buffer,
            objectName,
            'objects'
        );
        expect(storageLock.acquire).toHaveBeenCalledBefore(storageHandlerService.write);
        expect(storageLock.acquire).toHaveBeenCalledBefore(
            applicationsRepository.findByIdForUpdate
        );
        expect(filesRepository.insert).toHaveBeenCalledBefore(
            applicationsRepository.updateUsedBytes
        );
        expect(applicationsRepository.updateUsedBytes).toHaveBeenCalledWith(
            application.id,
            UsedBytes.from(17n)
        );
        expect(events).toEqual(['begin', 'commit']);
        expect(storageHandlerService.remove).not.toHaveBeenCalled();
    });

    test.each(['unknown', 'malformed'] as const)(
        'rejects %s multipart bytes before touching storage',
        async (kind) => {
            // ARRANGE
            const { handler, storageHandlerService } = createUploadSimpleFileFixture();

            // ACT
            const result = await handler.execute({
                ...fixture,
                contentType: 'multipart/form-data',
                buffer:
                    kind === 'malformed' ? Buffer.from('89504e470d0a1a0a', 'hex') : fixture.buffer,
            });
            // ASSERT
            expect(result).toEqual(failure(UNSUPPORTED_FILE_TYPE));
            expect(storageHandlerService.write).not.toHaveBeenCalled();
        }
    );

    test('rejects an unknown declared MIME type', async () => {
        // ARRANGE
        const { handler, storageHandlerService } = createUploadSimpleFileFixture();
        // ACT
        const actual = await handler.execute({
            ...command,
            mimeType: 'application/x-unknown-fixture',
        });

        // ASSERT
        expect(actual).toEqual(failure(UNSUPPORTED_FILE_TYPE));
        expect(storageHandlerService.write).not.toHaveBeenCalled();
    });

    test('detects multipart MIME and extension from the file bytes', async () => {
        // ARRANGE
        const { handler } = createUploadSimpleFileFixture();
        const buffer = Buffer.from(
            'R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7',
            'base64'
        );
        // ACT
        const result = await handler.execute({
            ...fixture,
            contentType: 'multipart/form-data',
            buffer,
        });
        // ASSERT
        expect(result).toMatchObject({
            ok: true,
            value: { mimeType: 'image/gif', extension: 'gif' },
        });
    });

    test.each(['application', 'workspace', 'app quota', 'system quota'] as const)(
        'rejects an unavailable %s before a filesystem write',
        async (kind) => {
            // ARRANGE
            const {
                handler,
                storageHandlerService,
                applicationsRepository,
                workspacesRepository,
                diskSpaceService,
            } = createUploadSimpleFileFixture();
            if (kind === 'application') applicationsRepository.findById.mockResolvedValue(null);
            if (kind === 'workspace') workspacesRepository.findById.mockResolvedValue(null);
            if (kind === 'app quota')
                applicationsRepository.findById.mockResolvedValue(
                    createApplication({ quotaBytes: '6' })
                );
            if (kind === 'system quota')
                diskSpaceService.getSpace.mockResolvedValue({
                    usedBytes: 100n,
                    availableBytes: 0n,
                });
            const reasons = {
                application: APPLICATION_NOT_FOUND,
                workspace: WORKSPACE_NOT_FOUND,
                'app quota': REQUESTED_QUOTA_EXCEEDED_AVAILABLE,
                'system quota': REQUESTED_QUOTA_EXCEEDED_AVAILABLE,
            };

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(reasons[kind]));
            expect(storageHandlerService.write).not.toHaveBeenCalled();
        }
    );

    test.each(['application', 'app quota', 'system quota'] as const)(
        'rejects publication if %s becomes unavailable under the lock',
        async (kind) => {
            // ARRANGE
            const {
                handler,
                storageHandlerService,
                filesRepository,
                diskSpaceService,
                applicationsRepository,
                events,
            } = createUploadSimpleFileFixture();
            if (kind === 'application')
                applicationsRepository.findByIdForUpdate.mockResolvedValue(null);
            if (kind === 'app quota')
                applicationsRepository.findByIdForUpdate.mockResolvedValue(
                    createApplication({ quotaBytes: '6' })
                );
            if (kind === 'system quota')
                diskSpaceService.getSpace
                    .mockResolvedValueOnce({ usedBytes: 10n, availableBytes: 90n })
                    .mockResolvedValueOnce({ usedBytes: 101n, availableBytes: 0n });

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(
                    kind === 'application'
                        ? APPLICATION_NOT_FOUND
                        : REQUESTED_QUOTA_EXCEEDED_AVAILABLE
                )
            );
            expect(events).toEqual(['begin', 'rollback']);
            expect(filesRepository.insert).not.toHaveBeenCalled();
            expect(storageHandlerService.write).not.toHaveBeenCalled();
            expect(storageHandlerService.remove).not.toHaveBeenCalled();
        }
    );

    test('protects the outstanding upload headroom before writing a simple file', async () => {
        // ARRANGE
        const { handler, uploadSessionsRepository, storageHandlerService } =
            createUploadSimpleFileFixture();
        uploadSessionsRepository.getAdmissionUsage.mockResolvedValue({
            outstandingSessions: 0n,
            pendingBytes: 84n,
        });

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
        expect(storageHandlerService.write).not.toHaveBeenCalled();
    });

    test('does not remove an existing destination when publication fails', async () => {
        // ARRANGE
        const { handler, storageHandlerService } = createUploadSimpleFileFixture();
        const error = new Error('Destination exists');
        storageHandlerService.write.mockRejectedValue(error);

        // ACT
        const result = handler.execute(command);

        // ASSERT
        await expect(result).rejects.toBe(error);
        expect(storageHandlerService.remove).not.toHaveBeenCalled();
    });

    test('removes the object when the database rejects the file insert', async () => {
        // ARRANGE
        const { handler, filesRepository, storageHandlerService, applicationsRepository, events } =
            createUploadSimpleFileFixture();
        const error = new Error('insert failed');
        filesRepository.insert.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(events).toEqual(['begin', 'rollback']);
        expect(applicationsRepository.updateUsedBytes).not.toHaveBeenCalled();
        expect(storageHandlerService.remove).toHaveBeenCalledExactlyOnceWith(objectName, 'objects');
    });

    test('preserves both errors when persistence and cleanup fail', async () => {
        // ARRANGE
        const { handler, filesRepository, storageHandlerService } = createUploadSimpleFileFixture();
        const error = new Error('insert failed');
        const cleanupError = new Error('cleanup failed');
        filesRepository.insert.mockRejectedValueOnce(error);
        storageHandlerService.remove.mockRejectedValueOnce(cleanupError);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toMatchObject({
            errors: [error, cleanupError],
        });
    });

    test('keeps a verified committed object when the commit acknowledgment is lost', async () => {
        // ARRANGE
        const { handler, filesRepository, storageHandlerService } = createUploadSimpleFileFixture(
            new Error('connection dropped')
        );
        filesRepository.insert.mockImplementationOnce(async (_scope, file) => {
            filesRepository.findById.mockResolvedValueOnce(file);
            return file;
        });

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { id: fileId, workspace: null },
        });
        expect(storageHandlerService.remove).not.toHaveBeenCalled();
    });

    test('removes the object when an ambiguous commit left no database record', async () => {
        // ARRANGE
        const error = new Error('connection dropped');
        const { handler, storageHandlerService } = createUploadSimpleFileFixture(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(storageHandlerService.remove).toHaveBeenCalledExactlyOnceWith(objectName, 'objects');
    });
});
