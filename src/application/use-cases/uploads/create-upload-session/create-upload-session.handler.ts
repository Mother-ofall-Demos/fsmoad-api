import { MAXIMUM_FILE_CHUNK_SIZE_BYTES } from '../../../../domain/constants/upload-session.constants.ts';
import { UpdateSessionFileChunk } from '../../../../domain/entities/upload-session/file-chunk.entity.ts';
import { UploadSession } from '../../../../domain/entities/upload-session/session.entity.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { SystemQuotaPort } from '../../../../domain/ports/system-quota.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { splitByteRanges } from '../../../../domain/shared/byte-ranges.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { ReservedBytes } from '../../../../domain/value-objects/application/reserved-bytes.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { Metadata } from '../../../../domain/value-objects/file/metadata.vo.ts';
import { MimeType } from '../../../../domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { ChunkObjectId } from '../../../../domain/value-objects/upload-session/chunk-object-id.vo.ts';
import { InitialByte } from '../../../../domain/value-objects/upload-session/initial-byte.vo.ts';
import { LastByte } from '../../../../domain/value-objects/upload-session/last-byte.vo.ts';
import { PartSign } from '../../../../domain/value-objects/upload-session/part-sign.vo.ts';
import { TotalSizeBytes } from '../../../../domain/value-objects/upload-session/total-size-bytes.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toUploadSessionDTO } from '../../../dtos/upload-session/upload-session.dto.ts';
import {
    assertFileNameAvailable,
    type FileNameRepositories,
} from '../../../shared/assert-file-name-available.ts';
import { hasApplicationCapacity } from '../../../shared/has-application-capacity.ts';
import { resolveFileType } from '../../../shared/resolve-file-type.ts';
import { saveFileWithNameRetry } from '../../../shared/save-file-with-name-retry.ts';
import type { CreateUploadSessionCommand } from './create-upload-session.command.ts';
import type { CreateUploadSessionResult } from './create-upload-session.result.ts';
import {
    APPLICATION_NOT_FOUND,
    NOT_MUCH_QUOTA_TO_BE_RESERVED,
    UNSUPPORTED_FILE_TYPE,
    WORKSPACE_NOT_FOUND,
} from './create-upload-session.result.ts';
import type { CreateUploadSessionUseCase } from './create-upload-session.usecase.ts';

interface CreateUploadSessionTransactionDependencies extends FileNameRepositories {
    applicationsRepository: ApplicationsRepositoryPort;
    uploadSessionsRepository: UploadSessionsRepositoryPort;
    uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
}

export class CreateUploadSessionHandler implements CreateUploadSessionUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly dbTransaction: DbTransactionPort<CreateUploadSessionTransactionDependencies>;
    private readonly digitsGenerator: DigitsGeneratorPort;
    private readonly idGenerator: IdGeneratorPort;
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly systemQuotaService: SystemQuotaPort;
    private readonly utcDateService: UtcDatePort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;

    constructor({
        applicationsRepository,
        dbTransaction,
        digitsGenerator,
        idGenerator,
        storageGeneratorService,
        utcDateService,
        systemQuotaService,
        workspacesRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        dbTransaction: DbTransactionPort<CreateUploadSessionTransactionDependencies>;
        digitsGenerator: DigitsGeneratorPort;
        idGenerator: IdGeneratorPort;
        storageGeneratorService: StorageGeneratorPort;
        utcDateService: UtcDatePort;
        systemQuotaService: SystemQuotaPort;
        workspacesRepository: WorkspacesRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.dbTransaction = dbTransaction;
        this.digitsGenerator = digitsGenerator;
        this.idGenerator = idGenerator;
        this.storageGeneratorService = storageGeneratorService;
        this.systemQuotaService = systemQuotaService;
        this.utcDateService = utcDateService;
        this.workspacesRepository = workspacesRepository;
    }

    async execute(command: CreateUploadSessionCommand): Promise<CreateUploadSessionResult> {
        // validate that the file type is supported by the system
        const fileType = await resolveFileType(undefined, command.mimeType);
        if (!fileType) {
            return failure(UNSUPPORTED_FILE_TYPE);
        }

        // initialize some data here
        const applicationId = ApplicationId.from(command.applicationId);
        const workspaceId = WorkspaceId.from(command.workspaceId);

        // fetch application and workspace to ensure they exist
        const application = await this.applicationsRepository.findById(applicationId);
        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        const workspace = await this.workspacesRepository.findById(applicationId, workspaceId);
        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        // check the capacity of the application and system quota here
        if (!(
            hasApplicationCapacity(application, command.totalSizeBytes) &&
            (await this.systemQuotaService.isAvailable(command.totalSizeBytes))
        )) {
            return failure(NOT_MUCH_QUOTA_TO_BE_RESERVED);
        }

        // create the upload session entity here
        const uploadSession = UploadSession.create(
            {
                applicationId,
                workspaceId,
                name: Name.from(command.name),
                namespace: Namespace.from(command.namespace),
                mimeType: MimeType.from(fileType.mimeType),
                extension: Extension.from(fileType.extension),
                totalSizeBytes: TotalSizeBytes.from(command.totalSizeBytes),
                metadata: Metadata.from(JSON.stringify(command.metadata)),
                fileChunks: [],
            },
            {
                idGenerator: this.idGenerator,
                utcDateService: this.utcDateService,
            }
        );

        // split the chunks here
        const fileChunksRanges = splitByteRanges(
            uploadSession.totalSizeBytes.value,
            BigInt(MAXIMUM_FILE_CHUNK_SIZE_BYTES)
        );

        // create file chunks based on the calculated ranges
        const fileChunks = fileChunksRanges.map((range, index) =>
            UpdateSessionFileChunk.create(
                {
                    uploadId: uploadSession.id,
                    partSign: PartSign.from(index + 1),
                    initialByte: InitialByte.from(range.start),
                    lastByte: LastByte.from(range.end),
                    objectId: ChunkObjectId.from(
                        this.storageGeneratorService.generateFileStagePartObjectId(
                            uploadSession.id.value,
                            this.storageGeneratorService.generateFileStagePartName(index + 1)
                        )
                    ),
                },
                {
                    idGenerator: this.idGenerator,
                    utcDateService: this.utcDateService,
                }
            )
        );

        // assign the file chunks to the upload session
        uploadSession.assignFileChunks(fileChunks);

        // persist the upload and return the result here
        return this.persistUpload(uploadSession, command.autoConfigName);
    }

    private async persistUpload(
        upload: UploadSession,
        autoConfigName: boolean
    ): Promise<CreateUploadSessionResult> {
        return this.dbTransaction.execute(
            async (transaction): Promise<CreateUploadSessionResult> => {
                // Read fresh accounting under the row lock before reserving space.
                const application = await transaction.applicationsRepository.findByIdForUpdate(
                    upload.applicationId
                );
                if (!application) {
                    return failure(APPLICATION_NOT_FOUND);
                }
                if (!hasApplicationCapacity(application, upload.totalSizeBytes.value)) {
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

                await transaction.uploadSessionFileChunksRepository.insertMany(upload.fileChunks);

                await transaction.applicationsRepository.updateReservedBytes(
                    upload.applicationId,
                    ReservedBytes.from(
                        application.reservedBytes.value + upload.totalSizeBytes.value
                    )
                );

                return success(toUploadSessionDTO(upload));
            }
        );
    }
}
