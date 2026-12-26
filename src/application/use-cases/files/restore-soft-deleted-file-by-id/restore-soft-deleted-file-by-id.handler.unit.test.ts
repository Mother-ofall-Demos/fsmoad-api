import { describe, expect, test } from 'vitest';

import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import {
    createRestoreSoftDeletedFileByIdFixture,
    deletion,
} from '../../../../../test/helpers/fixtures/files/restore-soft-deleted-file-by-id.helper.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import { NOTHING_TO_RESTORE } from './restore-soft-deleted-file-by-id.result.ts';

describe('RestoreSoftDeletedFileByIdHandler', () => {
    test('locks and restores the file within its scope and returns the persisted DTO', async () => {
        // ARRANGE
        const { file, filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture();
        const workspace = createWorkspace({
            id: file.workspaceId.value,
            applicationId: file.applicationId.value,
        });
        const restored = createFile({
            id: file.id.value,
            applicationId: file.applicationId.value,
            workspaceId: file.workspaceId.value,
            workspace,
        });
        filesRepository.restore.mockResolvedValue(restored);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(toFileDTO(restored)));

        expect(filesRepository.restore).toHaveBeenCalledExactlyOnceWith(
            { applicationId: file.applicationId, workspaceId: file.workspaceId },
            file.id
        );
        expect(events).toEqual(['begin', 'commit']);
    });

    test('returns file not found and rolls back when the scoped lookup is empty', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture();
        filesRepository.findByIdForUpdate.mockResolvedValue(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(filesRepository.restore).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('returns file not found and rolls back for a purged file', async () => {
        // ARRANGE
        const purged = createFile({ ...deletion, purgedAt: new Date('2026-11-20T10:00:00.000Z') });
        const { filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture(purged);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(filesRepository.restore).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });

    test.each([
        { scenario: 'a ready file', overrides: { status: FILE_STATUS.READY } },
        {
            scenario: 'a deleted file without a retention deadline',
            overrides: { ...deletion, retentionUntil: null },
        },
    ])('returns nothing to restore for $scenario', async ({ overrides }) => {
        // ARRANGE
        const { filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture(createFile(overrides));

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(NOTHING_TO_RESTORE));
        expect(filesRepository.restore).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'commit']);
    });

    test.each([
        { when: 'at', now: deletion.retentionUntil },
        { when: 'after', now: new Date(deletion.retentionUntil.getTime() + 1) },
    ])('returns nothing to restore $when the retention deadline', async ({ now }) => {
        // ARRANGE
        const { filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture(createFile(deletion), now);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(NOTHING_TO_RESTORE));
        expect(filesRepository.restore).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'commit']);
    });

    test('returns file not found and rolls back when the restore matches no row', async () => {
        // ARRANGE
        const { file, filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture();
        filesRepository.restore.mockRejectedValue(new EntityNotFoundError('File', file.id.value));

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(FILE_NOT_FOUND));
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates an unexpected restore error and rolls back', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture();
        const error = new Error('restore statement canceled');
        filesRepository.restore.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(events).toEqual(['begin', 'rollback']);
    });

    test('propagates a lookup error and rolls back before restoring', async () => {
        // ARRANGE
        const { filesRepository, events, handler, command } =
            createRestoreSoftDeletedFileByIdFixture();
        const error = new Error('database unavailable');
        filesRepository.findByIdForUpdate.mockRejectedValue(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(filesRepository.restore).not.toHaveBeenCalled();
        expect(events).toEqual(['begin', 'rollback']);
    });
});
