import { File } from '../../../../domain/entities/file/file.entity.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { StorageLockPort } from '../../../../domain/ports/storage-lock.port.ts';
import type { SystemQuotaPort } from '../../../../domain/ports/system-quota.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { validateSimpleFileUploadSize } from '../../../../domain/shared/storage-engine/simple-file-upload.ts';
import { APPLICATION_STATUS } from '../../../../domain/types/application/status.type.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { UsedBytes } from '../../../../domain/value-objects/application/used-bytes.vo.ts';
import { Checksum } from '../../../../domain/value-objects/file/checksum.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { Metadata } from '../../../../domain/value-objects/file/metadata.vo.ts';
import { MimeType } from '../../../../domain/value-objects/file/mime-type.vo.ts';
import { Name } from '../../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { SizeBytes } from '../../../../domain/value-objects/file/size-bytes.vo.ts';
import { Status } from '../../../../domain/value-objects/file/status.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../responses/applications.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import {
    assertFileNameAvailable,
    type FileNameRepositories,
} from '../../../shared/assert-file-name-available.ts';
import { hasApplicationCapacity } from '../../../shared/has-application-capacity.ts';
import { resolveFileType } from '../../../shared/resolve-file-type.ts';
import { saveFileWithNameRetry } from '../../../shared/save-file-with-name-retry.ts';
import type { UploadSimpleFileCommand } from './upload-simple-file.command.ts';
import { UNSUPPORTED_FILE_TYPE, type UploadSimpleFileResult } from './upload-simple-file.result.ts';
import type { UploadSimpleFileUseCase } from './upload-simple-file.usecase.ts';

interface UploadTransactionDependencies extends FileNameRepositories {
    applicationsRepository: ApplicationsRepositoryPort;
    filesRepository: FilesRepositoryPort;
    storageLock: StorageLockPort;
}

interface UploadSimpleFileDependencies extends Omit<
    UploadTransactionDependencies,
    'storageLock' | 'uploadSessionsRepository'
> {
    dbTransaction: DbTransactionPort<UploadTransactionDependencies>;
    digitsGenerator: DigitsGeneratorPort;
    idGenerator: IdGeneratorPort;
    storageGeneratorService: StorageGeneratorPort;
    storageHandlerService: StorageEnginePort;
    systemQuotaService: SystemQuotaPort;
    utcDateService: UtcDatePort;
    workspacesRepository: WorkspacesRepositoryPort;
}

export class UploadSimpleFileHandler implements UploadSimpleFileUseCase {
    private readonly dependencies: UploadSimpleFileDependencies;

    constructor(dependencies: UploadSimpleFileDependencies) {
        this.dependencies = dependencies;
    }

    async execute(command: UploadSimpleFileCommand): Promise<UploadSimpleFileResult> {
        const {
            applicationsRepository,
            idGenerator,
            storageGeneratorService,
            systemQuotaService,
            utcDateService,
            workspacesRepository,
        } = this.dependencies;

        // validate here that the file size is within allowed limits
        validateSimpleFileUploadSize(command.buffer);

        const fileType = await resolveFileType(command);
        if (!fileType) {
            return failure(UNSUPPORTED_FILE_TYPE);
        }

        // initialize data here
        const applicationId = ApplicationId.from(command.applicationId);
        const workspaceId = WorkspaceId.from(command.workspaceId);
        const sizeBytes = BigInt(command.buffer.length);

        // fetch application and workspace to ensure they exist and are active
        const application = await applicationsRepository.findById(applicationId);
        if (application?.status.value !== APPLICATION_STATUS.ACTIVE) {
            return failure(APPLICATION_NOT_FOUND);
        }

        // check if workspace exists and is active
        const workspace = await workspacesRepository.findById(applicationId, workspaceId);
        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        // check the capacity of the application and system quota
        if (!(
            hasApplicationCapacity(application, sizeBytes) &&
            (await systemQuotaService.isAvailable(sizeBytes))
        )) {
            return failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE);
        }

        // create the file entity and persist the object to storage
        const file = File.create(
            {
                applicationId,
                workspaceId,
                name: Name.forWrite(command.name),
                namespace: Namespace.forWrite(command.namespace),
                mimeType: MimeType.from(fileType.mimeType),
                extension: Extension.from(fileType.extension),
                checksum: Checksum.from(
                    storageGeneratorService.generateFileChecksum(command.buffer)
                ),
                metadata: Metadata.from('{}'),
                sizeBytes: SizeBytes.from(sizeBytes),
                status: Status.from(FILE_STATUS.READY),
            },
            { idGenerator, fileNameGenerator: storageGeneratorService, utcDateService }
        );

        // get the file's object name
        const objectName = storageGeneratorService.generateFinalSystemObjectId(
            file.objectId.value,
            file.id.value
        );

        // persist the file entity and handle the database transaction
        return this.persistFile(
            file,
            objectName,
            command.buffer,
            workspace.slug.value,
            command.autoConfigName ?? false
        );
    }

    private async persistFile(
        file: File,
        objectName: string,
        buffer: Buffer,
        workspaceSlug: string,
        autoConfigName: boolean
    ): Promise<UploadSimpleFileResult> {
        const { dbTransaction, filesRepository, storageHandlerService, systemQuotaService } =
            this.dependencies;
        const scope = { applicationId: file.applicationId, workspaceId: file.workspaceId };

        let commitMayHaveSucceeded = false;
        let written = false;

        const result = await dbTransaction
            .execute(async (transaction): Promise<UploadSimpleFileResult> => {
                await transaction.storageLock.acquire();

                // lock the application's record for update to prevent concurrent modifications
                const application = await transaction.applicationsRepository.findByIdForUpdate(
                    file.applicationId
                );

                // the following checks ensure that the application is active and has sufficient capacity
                // already checked in the execute main body but we need to re-validate within the transaction
                // to ensure consistency and that no conflicting changes have occurred concurrently
                if (application?.status.value !== APPLICATION_STATUS.ACTIVE) {
                    return failure(APPLICATION_NOT_FOUND);
                }
                if (!hasApplicationCapacity(application, file.sizeBytes.value)) {
                    return failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE);
                }

                // Keep the storage lock through publication so a simple upload cannot spend
                // space already promised to staged parts and their merged copies.
                const { pendingBytes } =
                    await transaction.uploadSessionsRepository.getAdmissionUsage(
                        file.applicationId
                    );
                if (!(await systemQuotaService.isAvailable(pendingBytes + file.sizeBytes.value))) {
                    return failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE);
                }
                await storageHandlerService.write(buffer, objectName, 'objects');
                written = true;

                // persist the file entity within the transaction - add file record to the persistent storage
                const persisted = await saveFileWithNameRetry(
                    file,
                    autoConfigName,
                    this.dependencies,
                    async (candidate) => {
                        await assertFileNameAvailable(candidate, transaction);
                        return transaction.filesRepository.insert(scope, candidate);
                    }
                );
                if (!persisted.ok) {
                    return persisted;
                }

                // calculate and update the application's used bytes within the transaction
                const applicationUsedBytes = UsedBytes.from(
                    application.usedBytes.value + file.sizeBytes.value
                );
                await transaction.applicationsRepository.updateUsedBytes(
                    file.applicationId,
                    applicationUsedBytes
                );

                const completed: UploadSimpleFileResult = success(
                    toFileDTO(persisted.value, workspaceSlug)
                );

                // sign the completion of the file upload within the transaction
                commitMayHaveSucceeded = true;

                return completed;
            })
            .catch(async (error: unknown): Promise<UploadSimpleFileResult> => {
                if (!written) {
                    throw error;
                }

                // A dropped connection can leave the commit outcome unknown.
                if (commitMayHaveSucceeded) {
                    const persisted = await filesRepository.findById(scope, file.id);
                    if (persisted) return success(toFileDTO(persisted, workspaceSlug));
                }

                // if the commit may not have succeeded, attempt to clean up the uploaded object from storage
                await storageHandlerService
                    .remove(objectName, 'objects')
                    .catch((cleanupError: unknown) => {
                        throw new AggregateError(
                            [error, cleanupError],
                            'File persistence and object cleanup failed'
                        );
                    });

                throw error;
            });

        // if something went wrong during the upload process, attempt to remove the uploaded object from storage
        if (!result.ok && written) {
            await storageHandlerService.remove(objectName, 'objects');
        }

        return result;
    }
}
