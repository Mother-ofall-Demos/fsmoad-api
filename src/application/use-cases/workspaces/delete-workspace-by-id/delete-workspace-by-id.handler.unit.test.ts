import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createDeleteWorkspaceByIdFixture } from '../../../../../test/helpers/fixtures/workspaces/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { UsedBytes } from '../../../../domain/value-objects/application/used-bytes.vo.ts';
import { FILE_NAME_ALREADY_EXISTS } from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import {
    INVALID_WORKSPACE_MOVE_DESTINATION,
    WORKSPACE_HAS_UPLOAD_SESSIONS,
} from './delete-workspace-by-id.result.ts';

describe('DeleteWorkspaceByIdHandler', () => {
    test('queues the workspace objects before deleting file rows and releasing accounted usage', async () => {
        // ARRANGE
        const {
            scope,
            workspacesRepository,
            filesRepository,
            applicationsRepository,
            pendingObjectDeletions,
            storageLock,
            events,
            handler,
            command,
        } = createDeleteWorkspaceByIdFixture();
        const files = [
            createFile({ sizeBytes: 11n }),
            createFile({
                id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc83',
                sizeBytes: 29n,
                status: FILE_STATUS.DELETED,
            }),
            createFile({
                id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc84',
                sizeBytes: 50n,
                status: FILE_STATUS.DELETED,
                purgedAt: new Date('2026-11-28'),
            }),
            createFile({
                id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc85',
                sizeBytes: 50n,
                status: FILE_STATUS.PENDING,
            }),
        ];
        filesRepository.listAllForUpdate.mockResolvedValue(files);

        // ACT
        const result = await handler.execute(command);

        // ASSERT
        expect(result).toEqual(success(null));
        expect(storageLock.acquire).toHaveBeenCalledBefore(
            applicationsRepository.findByIdForUpdate
        );

        expect(filesRepository.listAllForUpdate).toHaveBeenCalledExactlyOnceWith(scope);
        expect(pendingObjectDeletions.enqueueWorkspace).toHaveBeenCalledExactlyOnceWith(scope);
        expect(pendingObjectDeletions.enqueueWorkspace).toHaveBeenCalledBefore(
            filesRepository.hardDeleteBatch
        );
        expect(filesRepository.hardDeleteBatch).toHaveBeenCalledExactlyOnceWith(scope);
        expect(filesRepository.hardDeleteBatch).toHaveBeenCalledBefore(
            applicationsRepository.updateUsedBytes
        );
        expect(applicationsRepository.updateUsedBytes).toHaveBeenCalledExactlyOnceWith(
            scope.applicationId,
            UsedBytes.from(60n)
        );
        expect(applicationsRepository.updateUsedBytes).toHaveBeenCalledBefore(
            workspacesRepository.delete
        );
        expect(workspacesRepository.delete).toHaveBeenCalledExactlyOnceWith(
            scope.applicationId,
            scope.workspaceId
        );
        expect(events).toEqual(['begin', 'commit']);
    });

    test('keeps usage nonnegative when deleting files that predate accounting', async () => {
        // ARRANGE
        const { scope, applicationsRepository, filesRepository, handler, command } =
            createDeleteWorkspaceByIdFixture();
        filesRepository.listAllForUpdate.mockResolvedValue([createFile({ sizeBytes: 101n })]);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(applicationsRepository.updateUsedBytes).toHaveBeenCalledExactlyOnceWith(
            scope.applicationId,
            UsedBytes.from(0n)
        );
    });

    test('moves the batch before deleting the source, without deleting objects or changing usage', async () => {
        // ARRANGE
        const {
            scope,
            destination,
            workspacesRepository,
            filesRepository,
            applicationsRepository,
            pendingObjectDeletions,
            events,
            handler,
            moveCommand,
        } = createDeleteWorkspaceByIdFixture();

        // ACT
        const actual = await handler.execute(moveCommand);

        // ASSERT
        expect(actual).toEqual(success(null));

        expect(filesRepository.updateWorkspaceBatch).toHaveBeenCalledExactlyOnceWith(
            scope,
            destination.id
        );
        expect(filesRepository.updateWorkspaceBatch).toHaveBeenCalledBefore(
            workspacesRepository.delete
        );
        expect(workspacesRepository.delete).toHaveBeenCalledExactlyOnceWith(
            scope.applicationId,
            scope.workspaceId
        );
        expect(filesRepository.hardDeleteBatch).not.toHaveBeenCalled();
        expect(pendingObjectDeletions.enqueueWorkspace).not.toHaveBeenCalled();
        expect(applicationsRepository.updateUsedBytes).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'commit']);
    });

    test('checks destination names under the application lock before moving a batch', async () => {
        // ARRANGE
        const { scope, filesRepository, handler, moveCommand } = createDeleteWorkspaceByIdFixture();
        const file = createFile({
            applicationId: scope.applicationId.value,
            workspaceId: scope.workspaceId.value,
        });
        filesRepository.listAllForUpdate.mockResolvedValueOnce([file]);

        // ACT
        const actual = await handler.execute(moveCommand);

        // ASSERT
        expect(actual).toEqual(success(null));
    });

    test('does not move a batch over a name reserved by an upload session', async () => {
        // ARRANGE
        const {
            filesRepository,
            uploadSessionsRepository,
            workspacesRepository,
            handler,
            moveCommand,
            events,
        } = createDeleteWorkspaceByIdFixture();
        filesRepository.listAllForUpdate.mockResolvedValueOnce([createFile()]);
        uploadSessionsRepository.existsByName.mockResolvedValueOnce(true);

        // ACT
        const actual = await handler.execute(moveCommand);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
        expect(filesRepository.updateWorkspaceBatch).not.toHaveBeenCalled();
        expect(workspacesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each(['file', 'upload'] as const)(
        'renames a conflict with a destination %s before moving the batch',
        async (conflict) => {
            // ARRANGE
            const {
                scope,
                destination,
                filesRepository,
                uploadSessionsRepository,
                workspacesRepository,
                now,
                handler,
                moveCommand,
                events,
            } = createDeleteWorkspaceByIdFixture();
            const file = createFile({
                applicationId: scope.applicationId.value,
                workspaceId: scope.workspaceId.value,
            });
            filesRepository.listAllForUpdate.mockResolvedValueOnce([file]);
            const repository = conflict === 'file' ? filesRepository : uploadSessionsRepository;
            repository.existsByName.mockResolvedValueOnce(true);

            // ACT
            const actual = await handler.execute({
                ...moveCommand,
                autoConfigureConflictedFilenames: true,
            });

            // ASSERT
            expect(actual).toEqual(success(null));
            expect(file).toMatchObject({
                name: {
                    value: 'example-file-1234',
                },
                searchTerm: {
                    value: 'example-file-1234 documents application/pdf pdf',
                },
                updatedAt: now,
            });

            expect(filesRepository.updateDetails).toHaveBeenCalledExactlyOnceWith(scope, file);
            expect(filesRepository.updateDetails).toHaveBeenCalledBefore(
                filesRepository.updateWorkspaceBatch
            );
            expect(filesRepository.updateWorkspaceBatch).toHaveBeenCalledExactlyOnceWith(
                scope,
                destination.id
            );
            expect(filesRepository.updateWorkspaceBatch).toHaveBeenCalledBefore(
                workspacesRepository.delete
            );
            expect(events).toEqual(['begin', 'commit']);
        }
    );

    test('preserves available names when automatic renaming is enabled', async () => {
        // ARRANGE
        const { filesRepository, handler, moveCommand } = createDeleteWorkspaceByIdFixture();
        const file = createFile();
        filesRepository.listAllForUpdate.mockResolvedValueOnce([file]);

        // ACT
        const actual = await handler.execute({
            ...moveCommand,
            autoConfigureConflictedFilenames: true,
        });

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(file.name.value).toBe('example-file');

        expect(filesRepository.updateDetails).not.toHaveBeenCalled();
    });

    test('retries conflicting suffixes using the original filename', async () => {
        // ARRANGE
        const { filesRepository, digitsGenerator, handler, moveCommand } =
            createDeleteWorkspaceByIdFixture();
        filesRepository.listAllForUpdate.mockResolvedValueOnce([createFile()]);
        filesRepository.existsByName.mockResolvedValueOnce(true).mockResolvedValueOnce(true);
        digitsGenerator.generate.mockReturnValueOnce('1234').mockReturnValueOnce('5678');

        // ACT
        const actual = await handler.execute({
            ...moveCommand,
            autoConfigureConflictedFilenames: true,
        });

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(filesRepository.existsByName.mock.calls.map((call) => call[2].value)).toEqual([
            'example-file',
            'example-file-1234',
            'example-file-5678',
        ]);
        expect(filesRepository.updateDetails.mock.calls[0]?.[1].name.value).toBe(
            'example-file-5678'
        );
    });

    test('retries a suffix that collides with another file in the source batch', async () => {
        // ARRANGE
        const { filesRepository, digitsGenerator, handler, moveCommand } =
            createDeleteWorkspaceByIdFixture();
        filesRepository.listAllForUpdate.mockResolvedValueOnce([createFile()]);
        filesRepository.existsByName.mockResolvedValueOnce(true);
        filesRepository.updateDetails.mockRejectedValueOnce(new FileNameAlreadyExistsError());
        digitsGenerator.generate.mockReturnValueOnce('1234').mockReturnValueOnce('5678');

        // ACT
        const actual = await handler.execute({
            ...moveCommand,
            autoConfigureConflictedFilenames: true,
        });

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(filesRepository.updateDetails).toHaveBeenCalledTimes(2);
        expect(filesRepository.existsByName.mock.calls.map((call) => call[2].value)).toEqual([
            'example-file',
            'example-file-1234',
            'example-file-5678',
        ]);
    });

    test('rolls back without moving files when suffix attempts are exhausted', async () => {
        // ARRANGE
        const { filesRepository, workspacesRepository, handler, moveCommand, events } =
            createDeleteWorkspaceByIdFixture();
        filesRepository.listAllForUpdate.mockResolvedValueOnce([createFile()]);
        filesRepository.existsByName.mockResolvedValue(true);

        // ACT
        const actual = await handler.execute({
            ...moveCommand,
            autoConfigureConflictedFilenames: true,
        });

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));

        expect(filesRepository.updateDetails).not.toHaveBeenCalled();
        expect(filesRepository.updateWorkspaceBatch).not.toHaveBeenCalled();
        expect(workspacesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates unexpected rename errors and rolls back', async () => {
        // ARRANGE
        const { filesRepository, workspacesRepository, handler, moveCommand, events } =
            createDeleteWorkspaceByIdFixture();
        filesRepository.listAllForUpdate.mockResolvedValueOnce([createFile()]);
        filesRepository.existsByName.mockResolvedValueOnce(true);
        const error = new Error('database unavailable');
        filesRepository.updateDetails.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute({ ...moveCommand, autoConfigureConflictedFilenames: true });

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(filesRepository.updateWorkspaceBatch).not.toHaveBeenCalled();
        expect(workspacesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('does not move files when the owning application is missing', async () => {
        // ARRANGE
        const { applicationsRepository, filesRepository, handler, moveCommand } =
            createDeleteWorkspaceByIdFixture();
        applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(moveCommand);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
        expect(filesRepository.updateWorkspaceBatch).not.toHaveBeenCalled();
    });

    test('returns a name conflict and rolls back before deleting the source workspace', async () => {
        // ARRANGE
        const { filesRepository, workspacesRepository, events, handler, moveCommand } =
            createDeleteWorkspaceByIdFixture();
        filesRepository.updateWorkspaceBatch.mockRejectedValueOnce(
            new FileNameAlreadyExistsError()
        );

        // ACT
        const actual = await handler.execute(moveCommand);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
        expect(workspacesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates unexpected batch move errors and rolls back', async () => {
        // ARRANGE
        const { filesRepository, workspacesRepository, events, handler, moveCommand } =
            createDeleteWorkspaceByIdFixture();
        const error = new Error('database unavailable');
        filesRepository.updateWorkspaceBatch.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(moveCommand);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(workspacesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([null, 'self'] as const)(
        'rejects a move with destination %s before starting a transaction',
        async (value) => {
            // ARRANGE
            const { handler, moveCommand, events } = createDeleteWorkspaceByIdFixture();
            const moveFilesTo = value === 'self' ? moveCommand.workspaceId : value;

            // ACT
            const actual = await handler.execute({ ...moveCommand, moveFilesTo });

            // ASSERT
            expect(actual).toEqual(failure(INVALID_WORKSPACE_MOVE_DESTINATION));
            expect(events).toEqual([]);
        }
    );

    test.each(['source', 'destination'] as const)(
        'reports a missing %s without moving files',
        async (missing) => {
            // ARRANGE
            const { filesRepository, workspacesRepository, events, handler, moveCommand } =
                createDeleteWorkspaceByIdFixture();
            const lookup =
                missing === 'source'
                    ? workspacesRepository.findByIdForUpdate
                    : workspacesRepository.findById;
            lookup.mockResolvedValue(null);

            // ACT
            const actual = await handler.execute(moveCommand);

            // ASSERT
            expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
            expect(filesRepository.updateWorkspaceBatch).not.toHaveBeenCalled();
            expect(workspacesRepository.delete).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test.each(['application', 'workspace'] as const)(
        'does not purge files when the %s is missing',
        async (missing) => {
            // ARRANGE
            const {
                filesRepository,
                applicationsRepository,
                workspacesRepository,
                events,
                handler,
                command,
            } = createDeleteWorkspaceByIdFixture();
            if (missing === 'application')
                applicationsRepository.findByIdForUpdate.mockResolvedValue(null);
            else workspacesRepository.findByIdForUpdate.mockResolvedValue(null);

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
            expect(filesRepository.listAllForUpdate).not.toHaveBeenCalled();
            expect(workspacesRepository.delete).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test.each(['command', 'moveCommand'] as const)(
        'checks upload references under the source lock before any writes for %s',
        async (mode) => {
            // ARRANGE
            const fixture = createDeleteWorkspaceByIdFixture();
            const {
                scope,
                uploadSessionsRepository,
                workspacesRepository,
                filesRepository,
                pendingObjectDeletions,
                applicationsRepository,
                events,
                handler,
            } = fixture;
            uploadSessionsRepository.existsInWorkspace.mockResolvedValue(true);

            // ACT
            const result = await handler.execute(fixture[mode]);

            // ASSERT
            expect(result).toEqual(failure(WORKSPACE_HAS_UPLOAD_SESSIONS));
            expect(workspacesRepository.findByIdForUpdate).toHaveBeenCalledBefore(
                uploadSessionsRepository.existsInWorkspace
            );
            expect(uploadSessionsRepository.existsInWorkspace).toHaveBeenCalledExactlyOnceWith(
                scope
            );
            expect(filesRepository.listAllForUpdate).not.toHaveBeenCalled();
            expect(pendingObjectDeletions.enqueueWorkspace).not.toHaveBeenCalled();
            expect(applicationsRepository.updateUsedBytes).not.toHaveBeenCalled();
            expect(workspacesRepository.delete).not.toHaveBeenCalled();
            expect(events).toEqual(['begin', 'rollback']);
        }
    );

    test('rolls back before deleting file rows when queue persistence fails', async () => {
        // ARRANGE
        const {
            filesRepository,
            applicationsRepository,
            workspacesRepository,
            pendingObjectDeletions,
            events,
            handler,
            command,
        } = createDeleteWorkspaceByIdFixture();
        const error = new Error('queue unavailable');
        filesRepository.listAllForUpdate.mockResolvedValue([createFile({ sizeBytes: 11n })]);
        pendingObjectDeletions.enqueueWorkspace.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(filesRepository.hardDeleteBatch).not.toHaveBeenCalled();
        expect(applicationsRepository.updateUsedBytes).not.toHaveBeenCalled();
        expect(workspacesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('returns workspace not found for a missing scoped workspace', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createDeleteWorkspaceByIdFixture();
        workspacesRepository.delete.mockRejectedValue(
            new EntityNotFoundError('Workspace', command.workspaceId)
        );
        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
    });

    test.each(['applicationId', 'workspaceId'] as const)(
        'rejects invalid %s before querying',
        async (field) => {
            // ARRANGE
            const { workspacesRepository, handler, command } = createDeleteWorkspaceByIdFixture();
            // ACT
            const actual = handler.execute({ ...command, [field]: '' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(workspacesRepository.delete).not.toHaveBeenCalled();
        }
    );

    test('propagates unexpected workspace repository errors', async () => {
        // ARRANGE
        const { workspacesRepository, handler, command } = createDeleteWorkspaceByIdFixture();
        const error = new Error('database unavailable');
        workspacesRepository.delete.mockRejectedValue(error);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
