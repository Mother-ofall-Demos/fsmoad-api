import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createUpdateFileWorkspaceFixture } from '../../../../../test/helpers/fixtures/files/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NAME_ALREADY_EXISTS, FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import { NOTHING_TO_UPDATE } from './update-file-workspace.result.ts';

describe('UpdateFileWorkspaceHandler', () => {
    test('returns file not found when the owning application is missing', async () => {
        // ARRANGE
        const { applicationsRepository, handler, command } = createUpdateFileWorkspaceFixture();
        applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
    });

    test('rejects a destination name reserved by an upload session', async () => {
        // ARRANGE
        const { filesRepository, uploadSessionsRepository, handler, command, events } =
            createUpdateFileWorkspaceFixture();
        uploadSessionsRepository.existsByName.mockResolvedValueOnce(true);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));

        expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('writes the destination workspace using the source scope and returns the persisted DTO', async () => {
        // ARRANGE
        const { file, currentWorkspace, newWorkspace, filesRepository, now, handler, command } =
            createUpdateFileWorkspaceFixture();
        const persistedFile = createFile({
            id: file.id.value,
            applicationId: file.applicationId.value,
            workspaceId: newWorkspace.id.value,
        });
        persistedFile.changeWorkspace(newWorkspace.id, { utcDateService: { now: () => now } });
        filesRepository.updateWorkspace.mockResolvedValue(persistedFile);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(toFileDTO(persistedFile)));

        expect(filesRepository.updateWorkspace).toHaveBeenCalledExactlyOnceWith(
            { applicationId: file.applicationId, workspaceId: currentWorkspace.id },
            expect.objectContaining({ workspaceId: newWorkspace.id, updatedAt: now })
        );
    });

    test('returns nothing to update when both workspaces are the same', async () => {
        // ARRANGE
        const { filesRepository, handler, command } = createUpdateFileWorkspaceFixture();

        // ACT
        const actual = await handler.execute({
            ...command,
            newWorkspaceId: command.currentWorkspaceId,
        });

        // ASSERT
        expect(actual).toEqual(success(NOTHING_TO_UPDATE));

        expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
    });

    test('returns nothing to update when the destination UUID differs only in case', async () => {
        // ARRANGE
        const { file, currentWorkspace, filesRepository, workspacesRepository, handler, command } =
            createUpdateFileWorkspaceFixture();
        const updatedAt = file.updatedAt;
        workspacesRepository.findById.mockResolvedValue(currentWorkspace);

        // ACT
        const actual = await handler.execute({
            ...command,
            newWorkspaceId: command.currentWorkspaceId.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(success(NOTHING_TO_UPDATE));

        expect(file.updatedAt).toEqual(updatedAt);
        expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
    });

    test('returns file not found when the scoped lookup has no result', async () => {
        // ARRANGE
        const { filesRepository, handler, command } = createUpdateFileWorkspaceFixture();
        filesRepository.findByIdForApplication.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
    });

    test('returns workspace not found when the destination lookup has no result', async () => {
        // ARRANGE
        const { filesRepository, workspacesRepository, handler, command } =
            createUpdateFileWorkspaceFixture();
        workspacesRepository.findById.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
        expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
    });

    test('returns workspace not found when the file belongs to a different source workspace', async () => {
        // ARRANGE
        const { file, currentWorkspace, filesRepository, handler, command } =
            createUpdateFileWorkspaceFixture();
        const updatedAt = file.updatedAt;

        // ACT
        const actual = await handler.execute({
            ...command,
            currentWorkspaceId: 'd4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        });

        // ASSERT
        expect(actual).toEqual(failure(WORKSPACE_NOT_FOUND));
        expect(file).toMatchObject({
            workspaceId: currentWorkspace.id,
            updatedAt,
        });

        expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
    });

    test.each(['applicationId', 'fileId', 'currentWorkspaceId', 'newWorkspaceId'] as const)(
        'rejects an invalid %s before accessing either repository',
        async (field) => {
            // ARRANGE
            const { filesRepository, handler, command } = createUpdateFileWorkspaceFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);

            expect(filesRepository.updateWorkspace).not.toHaveBeenCalled();
        }
    );

    test.each([
        { entity: 'File', idField: 'fileId', reason: FILE_NOT_FOUND },
        { entity: 'Workspace', idField: 'newWorkspaceId', reason: WORKSPACE_NOT_FOUND },
    ] as const)(
        'maps a missing $entity during the write to $reason',
        async ({ entity, idField, reason }) => {
            // ARRANGE
            const { filesRepository, handler, command } = createUpdateFileWorkspaceFixture();
            filesRepository.updateWorkspace.mockRejectedValue(
                new EntityNotFoundError(entity, command[idField])
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(reason));
        }
    );

    test('returns a conflict when the name is taken in the destination workspace', async () => {
        // ARRANGE
        const { filesRepository, handler, command } = createUpdateFileWorkspaceFixture();
        filesRepository.updateWorkspace.mockRejectedValue(new FileNameAlreadyExistsError());

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
    });

    test.each([new Error('database unavailable'), new EntityNotFoundError('Application', 'id')])(
        'propagates an unexpected write error (%s)',
        async (error) => {
            // ARRANGE
            const { filesRepository, handler, command } = createUpdateFileWorkspaceFixture();
            filesRepository.updateWorkspace.mockRejectedValue(error);

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
        }
    );
});
