import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import type { RestoreSoftDeletedFileByIdCommand } from './restore-soft-deleted-file-by-id.command.ts';
import type { RestoreSoftDeletedFileByIdResult } from './restore-soft-deleted-file-by-id.result.ts';
import { NOTHING_TO_RESTORE } from './restore-soft-deleted-file-by-id.result.ts';
import type { RestoreSoftDeletedFileByIdUseCase } from './restore-soft-deleted-file-by-id.usecase.ts';

type RestoreFileDbTransaction = DbTransactionPort<{ filesRepository: FilesRepositoryPort }>;

export class RestoreSoftDeletedFileByIdHandler implements RestoreSoftDeletedFileByIdUseCase {
    private readonly dbTransaction: RestoreFileDbTransaction;
    private readonly utcDateService: UtcDatePort;

    constructor({
        dbTransaction,
        utcDateService,
    }: {
        dbTransaction: RestoreFileDbTransaction;
        utcDateService: UtcDatePort;
    }) {
        this.dbTransaction = dbTransaction;
        this.utcDateService = utcDateService;
    }

    async execute(
        command: RestoreSoftDeletedFileByIdCommand
    ): Promise<RestoreSoftDeletedFileByIdResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const fileId = FileId.from(command.fileId);

        return this.dbTransaction.execute(async ({ filesRepository }) => {
            // should lock the file row for update to prevent race conditions
            const file = await filesRepository.findByIdForUpdate(applicationId, fileId);

            if (!file) {
                return failure(FILE_NOT_FOUND);
            }

            if (file.isPurged()) {
                return failure(FILE_NOT_FOUND);
            }

            if (!file.isSoftDeleted(this.utcDateService)) {
                return success(NOTHING_TO_RESTORE);
            }

            try {
                const restoredFile = await filesRepository.restore(
                    { applicationId, workspaceId: file.workspaceId },
                    file.id
                );

                return success(toFileDTO(restoredFile));
            } catch (error) {
                if (error instanceof EntityNotFoundError) {
                    return failure(FILE_NOT_FOUND);
                }

                throw error;
            }
        });
    }
}
