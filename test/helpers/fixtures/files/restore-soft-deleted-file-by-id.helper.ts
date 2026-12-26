import { RestoreSoftDeletedFileByIdHandler } from '../../../../src/application/use-cases/files/restore-soft-deleted-file-by-id/restore-soft-deleted-file-by-id.handler.ts';
import { FILE_STATUS } from '../../../../src/domain/types/file/status.type.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createFile } from '../../factories/file.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import { createFileCommand, createFileLookupDependencies } from './dependencies.helper.ts';

const deletion = {
    status: FILE_STATUS.DELETED,
    deletedAt: new Date('2026-11-12T10:00:00.000Z'),
    retentionUntil: new Date('2026-11-19T10:00:00.000Z'),
};

export function createRestoreSoftDeletedFileByIdFixture(
    file = createFile(deletion),
    now = new Date(deletion.retentionUntil.getTime() - 1)
) {
    const { filesRepository } = createFileLookupDependencies(file, 'findByIdForUpdate');
    const events: string[] = [];
    const handler = new RestoreSoftDeletedFileByIdHandler({
        dbTransaction: createMockDbTransaction({ filesRepository }, events),
        utcDateService: createMockUtcDateService(() => now),
    });
    const command = createFileCommand(file, { uppercase: true });
    return { file, filesRepository, events, handler, command };
}

export { deletion };
