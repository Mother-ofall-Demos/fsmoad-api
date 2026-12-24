import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import type { DeleteFileByIdCommand } from './delete-file-by-id.command.ts';
import type { DeleteFileByIdResult } from './delete-file-by-id.result.ts';
import type { DeleteFileByIdUseCase } from './delete-file-by-id.usecase.ts';

type DeleteFileDbTransaction = DbTransactionPort<{ filesRepository: FilesRepositoryPort }>;

export class DeleteFileByIdHandler implements DeleteFileByIdUseCase {
    private readonly dbTransaction: DeleteFileDbTransaction;

    constructor({ dbTransaction }: { dbTransaction: DeleteFileDbTransaction }) {
        this.dbTransaction = dbTransaction;
    }

    async execute(command: DeleteFileByIdCommand): Promise<DeleteFileByIdResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const fileId = FileId.from(command.fileId);

        return this.dbTransaction.execute(async ({ filesRepository }) => {
            const file = await filesRepository.findByIdForUpdate(applicationId, fileId);
            if (!file) {
                return failure(FILE_NOT_FOUND);
            }
            if (file.status.value === FILE_STATUS.DELETED) {
                return success(null);
            }
            if (!file.isAvailable()) {
                return failure(FILE_NOT_FOUND);
            }

            try {
                await filesRepository.delete(
                    { applicationId, workspaceId: file.workspaceId },
                    fileId,
                    file.rowVersion
                );
            } catch (error) {
                if (error instanceof EntityNotFoundError) {
                    return failure(FILE_NOT_FOUND);
                }
                throw error;
            }

            return success(null);
        });
    }
}
