import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_STATUS } from '../../../../domain/types/upload-session/session-status.types.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { ReservedBytes } from '../../../../domain/value-objects/application/reserved-bytes.vo.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import type { CancelUploadSessionCommand } from './cancel-upload-session.command.ts';
import {
    type CancelUploadSessionResult,
    COMPLETED_SESSION_COULD_NOT_BE_CANCELLED,
    UPLOAD_RESERVATION_MISSING,
} from './cancel-upload-session.result.ts';
import type { CancelUploadSessionUseCase } from './cancel-upload-session.usecase.ts';

interface CancellationRepositories {
    applicationsRepository: ApplicationsRepositoryPort;
    uploadSessionsRepository: UploadSessionsRepositoryPort;
}

interface CancelUploadSessionDependencies {
    dbTransaction: DbTransactionPort<CancellationRepositories>;
    storageHandlerService: StorageEnginePort;
}

export class CancelUploadSessionHandler implements CancelUploadSessionUseCase {
    private readonly dependencies: CancelUploadSessionDependencies;

    constructor(dependencies: CancelUploadSessionDependencies) {
        this.dependencies = dependencies;
    }

    async execute(command: CancelUploadSessionCommand): Promise<CancelUploadSessionResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const uploadSessionId = UploadSessionId.from(command.uploadSessionId);
        const { dbTransaction, storageHandlerService } = this.dependencies;

        const cancelled = await dbTransaction.execute(
            async ({
                applicationsRepository,
                uploadSessionsRepository,
            }): Promise<CancelUploadSessionResult> => {
                // Match completion's lock order before changing the reservation or session.
                const application = await applicationsRepository.findByIdForUpdate(applicationId);
                if (!application) {
                    return failure(UPLOAD_SESSION_NOT_FOUND);
                }

                const upload = await uploadSessionsRepository.findByIdForUpdate(
                    applicationId,
                    uploadSessionId
                );
                if (!upload) {
                    return failure(UPLOAD_SESSION_NOT_FOUND);
                }

                const status = upload.status.value;
                if (
                    status === UPLOAD_SESSION_STATUS.COMMITTING ||
                    status === UPLOAD_SESSION_STATUS.COMPLETED
                ) {
                    return failure(COMPLETED_SESSION_COULD_NOT_BE_CANCELLED);
                }
                if (status === UPLOAD_SESSION_STATUS.ABORTED) {
                    return success(null);
                }

                const reservedBytes = application.reservedBytes.value - upload.totalSizeBytes.value;
                if (reservedBytes < 0n) {
                    return failure(UPLOAD_RESERVATION_MISSING);
                }

                // abort upload
                upload.abort();

                await uploadSessionsRepository.update({ applicationId }, upload);
                await applicationsRepository.updateReservedBytes(
                    applicationId,
                    ReservedBytes.from(reservedBytes)
                );

                return success(null);
            }
        );

        if (!cancelled.ok) {
            return cancelled;
        }

        // Commit the closed state before irreversible cleanup. An aborted session can retry cleanup.
        await storageHandlerService.deleteUploadParts(uploadSessionId.value);

        return success(null);
    }
}
