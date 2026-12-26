import { describe, expect, test } from 'vitest';

import { createDeleteFileByIdFixture } from '../../../../../test/helpers/fixtures/files/handlers.helper.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';

describe('DeleteFileByIdHandler', () => {
    test('locks and soft-deletes the file within its application and workspace', async () => {
        // ARRANGE
        const { file, filesRepository, events, handler, command } = createDeleteFileByIdFixture();

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(null));

        expect(filesRepository.delete).toHaveBeenCalledExactlyOnceWith(
            { applicationId: file.applicationId, workspaceId: file.workspaceId },
            file.id,
            file.rowVersion
        );
        expect(events).toEqual(['begin', 'commit']);
    });

    test('returns success for a previously deleted file without writing it again', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createDeleteFileByIdFixture(
            FILE_STATUS.DELETED
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(filesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'commit']);
    });

    test('returns file not found when the scoped lookup has no result', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createDeleteFileByIdFixture();
        filesRepository.findByIdForUpdate.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(filesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([FILE_STATUS.PENDING, FILE_STATUS.PROCESSING, FILE_STATUS.FAILED])(
        'returns file not found for a %s file',
        async (status) => {
            // ARRANGE
            const { filesRepository, handler, command } = createDeleteFileByIdFixture(status);

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(failure(FILE_NOT_FOUND));
            expect(filesRepository.delete).not.toHaveBeenCalled();
        }
    );

    test('returns file not found and rolls back when the delete matches no row', async () => {
        // ARRANGE
        const { file, filesRepository, events, handler, command } = createDeleteFileByIdFixture();
        filesRepository.delete.mockRejectedValue(new EntityNotFoundError('File', file.id.value));

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates a write error after locking the file and rolls back', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createDeleteFileByIdFixture();
        const error = new Error('delete statement canceled');
        filesRepository.delete.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates a lookup error and rolls back', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } = createDeleteFileByIdFixture();
        const error = new Error('database unavailable');
        filesRepository.findByIdForUpdate.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(filesRepository.delete).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });
});
