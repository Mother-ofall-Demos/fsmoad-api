import { describe, expect, test } from 'vitest';

import { createUpdateFileByIdFixture } from '../../../../../test/helpers/fixtures/files/handlers.helper.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NAME_ALREADY_EXISTS, FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

describe('UpdateFileByIdHandler', () => {
    test('does not write when the application no longer exists', async () => {
        // ARRANGE
        const { applicationsRepository, handler, command } = createUpdateFileByIdFixture();
        applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
    });

    test('rejects a name reserved by a session while excluding the file being updated', async () => {
        // ARRANGE
        const { filesRepository, uploadSessionsRepository, handler, command } =
            createUpdateFileByIdFixture();
        uploadSessionsRepository.existsByName.mockResolvedValueOnce(true);

        // ACT
        const actual = await handler.execute({ ...command, name: 'reserved' });

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));

        expect(filesRepository.updateDetails).not.toHaveBeenCalled();
    });

    test('updates details and refreshes the search term in the file scope', async () => {
        // ARRANGE
        const { file, filesRepository, now, events, handler, command } =
            createUpdateFileByIdFixture();
        const details = {
            name: 'quarterly-report',
            namespace: 'reports',
            metadata: { reviewed: true, tags: ['finance'] },
        };

        // ACT
        const actual = await handler.execute({ ...command, ...details });

        // ASSERT
        expect(actual).toEqual(success({ ...toFileDTO(file), ...details, updatedAt: now }));

        expect(filesRepository.updateDetails).toHaveBeenCalledExactlyOnceWith(
            { applicationId: file.applicationId, workspaceId: file.workspaceId },
            file
        );
        expect(file.searchTerm.value).toBe('quarterly-report reports application/pdf pdf');
        expect(events).toEqual(['begin', 'commit']);
    });

    test('preserves omitted fields in a partial update', async () => {
        // ARRANGE
        const { file, handler, command, now } = createUpdateFileByIdFixture();
        const original = toFileDTO(file);

        // ACT
        const actual = await handler.execute({ ...command, namespace: 'archive' });

        // ASSERT
        expect(actual).toEqual(
            success({
                ...original,
                namespace: 'archive',
                updatedAt: now,
                contentPaths: {
                    v1: {
                        ...original.contentPaths.v1,
                        full: '/v1/files/my-workspace/archive/example-file.pdf',
                    },
                },
            })
        );
        expect(file.searchTerm.value).toBe('example-file archive application/pdf pdf');
    });

    test('retries the updated name and persists the other requested changes', async () => {
        // ARRANGE
        const { file, filesRepository, handler, command } = createUpdateFileByIdFixture();
        filesRepository.updateDetails.mockRejectedValueOnce(new FileNameAlreadyExistsError());
        const metadata = { reviewed: true };

        // ACT
        const actual = await handler.execute({
            ...command,
            autoConfigName: true,
            name: 'report',
            namespace: 'archive',
            metadata,
        });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { name: 'report-1234', namespace: 'archive', metadata },
        });
        expect(file.searchTerm.value).toBe('report-1234 archive application/pdf pdf');
    });

    test('returns a name conflict when automatic configuration is disabled', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createUpdateFileByIdFixture();
        filesRepository.updateDetails.mockRejectedValueOnce(new FileNameAlreadyExistsError());

        // ACT
        const actual = await handler.execute({ ...command, name: 'report', autoConfigName: false });

        // ASSERT
        expect(actual).toEqual(failure(FILE_NAME_ALREADY_EXISTS));
        expect(filesRepository.updateDetails).toHaveBeenCalledTimes(1);
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('returns file not found without a write when the scoped lookup is empty', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createUpdateFileByIdFixture();
        filesRepository.findByIdForUpdate.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute({ ...command, metadata: {} });

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(filesRepository.updateDetails).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates an unexpected write error and rolls back', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createUpdateFileByIdFixture();
        const error = new Error('database unavailable');
        filesRepository.updateDetails.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ ...command, metadata: {} });

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(events).toEqual(['begin', 'rollback']);
    });
});
