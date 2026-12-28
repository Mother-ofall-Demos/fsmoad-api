import { MAXIMUM_OUTSTANDING_UPLOADS } from '../../../../domain/constants/upload-session.constants.ts';
import { UploadSession } from '../../../../domain/entities/upload-session/session.entity.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageLockPort } from '../../../../domain/ports/storage-lock.port.ts';
import type { SystemQuotaPort } from '../../../../domain/ports/system-quota.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { MAX_PAGE_LIMIT } from '../../../../domain/schemas/pagination.schema.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_STATUS } from '../../../../domain/types/application/status.type.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { ReservedBytes } from '../../../../domain/value-objects/application/reserved-bytes.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { Metadata } from '../../../../domain/value-objects/file/metadata.vo.ts';
import { MimeType } from '../../../../domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { PartsOnDemand } from '../../../../domain/value-objects/upload-session/parts-on-demand.vo.ts';
import { TotalSizeBytes } from '../../../../domain/value-objects/upload-session/total-size-bytes.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import type { UploadCreationLimiter } from '../../../services/uploads/upload-creation-limiter.ts';
import {
    assertFileNameAvailable,
    type FileNameRepositories,
} from '../../../shared/assert-file-name-available.ts';
import { hasApplicationCapacity } from '../../../shared/has-application-capacity.ts';
import { resolveFileType } from '../../../shared/resolve-file-type.ts';
import { saveFileWithNameRetry } from '../../../shared/save-file-with-name-retry.ts';
import { plannedPartPage, uploadPartCount } from '../../../shared/upload-part-plan.ts';
import type { CreateUploadSessionCommand } from './create-upload-session.command.ts';
import type { CreateUploadSessionResult } from './create-upload-session.result.ts';
import {
    APPLICATION_NOT_FOUND,
    NOT_MUCH_QUOTA_TO_BE_RESERVED,
    TOO_MANY_OUTSTANDING_UPLOADS,
    UNSUPPORTED_FILE_TYPE,
    UPLOAD_CREATION_BUSY,
    WORKSPACE_NOT_FOUND,
} from './create-upload-session.result.ts';
import type { CreateUploadSessionUseCase } from './create-upload-session.usecase.ts';

interface CreateUploadSessionTransactionDependencies extends FileNameRepositories {
    applicationsRepository: ApplicationsRepositoryPort;
    storageLock: StorageLockPort;
    systemQuotaService: SystemQuotaPort;
    uploadSessionsRepository: UploadSessionsRepositoryPort;
    uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
}

export class CreateUploadSessionHandler implements CreateUploadSessionUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly dbTransaction: DbTransactionPort<CreateUploadSessionTransactionDependencies>;
    private readonly digitsGenerator: DigitsGeneratorPort;
    private readonly idGenerator: IdGeneratorPort;
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly uploadCreationLimiter: UploadCreationLimiter;
    private readonly utcDateService: UtcDatePort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;

    constructor({
        applicationsRepository,
        dbTransaction,
        digitsGenerator,
        idGenerator,
        storageGeneratorService,
        utcDateService,
        uploadCreationLimiter,
        workspacesRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        dbTransaction: DbTransactionPort<CreateUploadSessionTransactionDependencies>;
        digitsGenerator: DigitsGeneratorPort;
        idGenerator: IdGeneratorPort;
        storageGeneratorService: StorageGeneratorPort;
        utcDateService: UtcDatePort;
        uploadCreationLimiter: UploadCreationLimiter;
        workspacesRepository: WorkspacesRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.dbTransaction = dbTransaction;
        this.digitsGenerator = digitsGenerator;
        this.idGenerator = idGenerator;
        this.storageGeneratorService = storageGeneratorService;
        this.uploadCreationLimiter = uploadCreationLimiter;
        this.utcDateService = utcDateService;
        this.workspacesRepository = workspacesRepository;
    }

    async execute(command: CreateUploadSessionCommand): Promise<CreateUploadSessionResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        if (!this.uploadCreationLimiter.tryAcquire(applicationId.value)) {
            return failure(UPLOAD_CREATION_BUSY);
        }
        try {
            return await this.create(command, applicationId);
        } finally {
            this.uploadCreationLimiter.release(applicationId.value);
        }
    }

    private async create(
        command: CreateUploadSessionCommand,
        applicationId: ApplicationId
    ): Promise<CreateUploadSessionResult> {
        const fileType = await resolveFileType(undefined, command.mimeType);
        if (!fileType) {
            return failure(UNSUPPORTED_FILE_TYPE);
        }

        const workspaceId = WorkspaceId.from(command.workspaceId);

        // fetch application and workspace to ensure they exist
        const application = await this.applicationsRepository.findById(applicationId);
        if (application?.status.value !== APPLICATION_STATUS.ACTIVE) {
            return failure(APPLICATION_NOT_FOUND);
        }

        const workspace = await this.workspacesRepository.findById(applicationId, workspaceId);
        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        if (!hasApplicationCapacity(application, command.totalSizeBytes)) {
            return failure(NOT_MUCH_QUOTA_TO_BE_RESERVED);
        }

        const uploadSession = UploadSession.create(
            {
                applicationId,
                workspaceId,
                name: Name.forWrite(command.name),
                namespace: Namespace.forWrite(command.namespace),
                mimeType: MimeType.from(fileType.mimeType),
                extension: Extension.from(fileType.extension),
                totalSizeBytes: TotalSizeBytes.from(command.totalSizeBytes),
                metadata: Metadata.from(JSON.stringify(command.metadata)),
                partsOnDemand: PartsOnDemand.from(
                    uploadPartCount(command.totalSizeBytes) > MAX_PAGE_LIMIT
                ),
                fileChunks: [],
            },
            {
                idGenerator: this.idGenerator,
                utcDateService: this.utcDateService,
            }
        );

        return this.persistUpload(uploadSession, command.autoConfigName);
    }

    private async persistUpload(
        upload: UploadSession,
        autoConfigName: boolean
    ): Promise<CreateUploadSessionResult> {
        return this.dbTransaction.execute(
            async (transaction): Promise<CreateUploadSessionResult> => {
                await transaction.storageLock.acquire();
                // Recheck eligibility and accounting under the row lock before reserving space.
                const application = await transaction.applicationsRepository.findByIdForUpdate(
                    upload.applicationId
                );
                if (application?.status.value !== APPLICATION_STATUS.ACTIVE) {
                    return failure(APPLICATION_NOT_FOUND);
                }
                if (!hasApplicationCapacity(application, upload.totalSizeBytes.value)) {
                    return failure(NOT_MUCH_QUOTA_TO_BE_RESERVED);
                }

                const usage = await transaction.uploadSessionsRepository.getAdmissionUsage(
                    upload.applicationId
                );
                if (usage.outstandingSessions >= MAXIMUM_OUTSTANDING_UPLOADS) {
                    return failure(TOO_MANY_OUTSTANDING_UPLOADS);
                }
                const requiredBytes = usage.pendingBytes + 2n * upload.totalSizeBytes.value;
                if (!(await transaction.systemQuotaService.isAvailable(requiredBytes))) {
                    return failure(NOT_MUCH_QUOTA_TO_BE_RESERVED);
                }

                const persisted = await saveFileWithNameRetry(
                    upload,
                    autoConfigName,
                    { digitsGenerator: this.digitsGenerator, utcDateService: this.utcDateService },
                    async (candidate) => {
                        await assertFileNameAvailable(candidate, transaction);
                        return transaction.uploadSessionsRepository.insert(
                            {
                                applicationId: candidate.applicationId,
                                workspaceId: candidate.workspaceId,
                            },
                            candidate
                        );
                    }
                );
                if (!persisted.ok) {
                    return persisted;
                }

                const parts = plannedPartPage(upload, 1, this.storageGeneratorService, []);
                if (parts.data.length > 0) {
                    await transaction.uploadSessionFileChunksRepository.insertMany(parts.data);
                }

                await transaction.applicationsRepository.updateReservedBytes(
                    upload.applicationId,
                    ReservedBytes.from(
                        application.reservedBytes.value + upload.totalSizeBytes.value
                    )
                );

                return success(toUploadSessionDTO(upload, parts));
            }
        );
    }
}
