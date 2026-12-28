import { File } from '../../../../domain/entities/file/file.entity.ts';
import type { UploadSession } from '../../../../domain/entities/upload-session/session.entity.ts';
import { StorageEngineUploadPartsMissingError } from '../../../../domain/errors/storage-engine.errors.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { MAX_PAGE_LIMIT } from '../../../../domain/schemas/pagination.schema.ts';
import { failure, type Result, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_STATUS } from '../../../../domain/types/application/status.type.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../../../domain/types/upload-session/file-chunk-status.types.ts';
import { UPLOAD_SESSION_STATUS } from '../../../../domain/types/upload-session/session-status.types.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { ReservedBytes } from '../../../../domain/value-objects/application/reserved-bytes.vo.ts';
import { UsedBytes } from '../../../../domain/value-objects/application/used-bytes.vo.ts';
import { Checksum } from '../../../../domain/value-objects/file/checksum.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { ObjectId } from '../../../../domain/value-objects/file/object-id.vo.ts';
import { SizeBytes } from '../../../../domain/value-objects/file/size-bytes.vo.ts';
import { Status } from '../../../../domain/value-objects/file/status.vo.ts';
import { FilePublicationMetadata } from '../../../../domain/value-objects/upload-session/file-publication-metadata.vo.ts';
import { Id as UploadId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { UPLOAD_SESSION_NOT_FOUND } from '../../../responses/upload-sessions.responses.ts';
import type { CompleteUploadSessionCommand } from './complete-upload-session.command.ts';
import {
    type CompleteUploadSessionError,
    type CompleteUploadSessionResult,
    UPLOAD_CANNOT_BE_COMPLETED,
    UPLOAD_PARTS_INCOMPLETE,
} from './complete-upload-session.result.ts';
import type { CompleteUploadSessionUseCase } from './complete-upload-session.usecase.ts';

interface CompletionRepositories {
    applicationsRepository: ApplicationsRepositoryPort;
    filesRepository: FilesRepositoryPort;
    uploadSessionsRepository: UploadSessionsRepositoryPort;
    uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
}

interface CompleteUploadSessionDependencies {
    dbTransaction: DbTransactionPort<CompletionRepositories>;
    idGenerator: IdGeneratorPort;
    storageGeneratorService: StorageGeneratorPort;
    storageHandlerService: StorageEnginePort;
    utcDateService: UtcDatePort;
}

async function countCompleteParts(
    upload: UploadSession,
    repository: UploadSessionFileChunksRepositoryPort
): Promise<number | null> {
    let offset = 0n;
    let count = 0;
    for (;;) {
        const parts = await repository.getPartRange(upload.id, count + 1, MAX_PAGE_LIMIT);
        for (const part of parts) {
            if (
                part.status.value !== UPLOAD_SESSION_CHUNK_STATUS.COMPLETED ||
                part.partSign.value !== count + 1 ||
                part.initialByte.value !== offset ||
                part.lastByte.value <= offset
            ) {
                return null;
            }
            offset = part.lastByte.value;
            count++;
        }
        if (parts.length < MAX_PAGE_LIMIT) break;
    }
    return offset === upload.totalSizeBytes.value ? count : null;
}

export class CompleteUploadSessionHandler implements CompleteUploadSessionUseCase {
    private readonly dependencies: CompleteUploadSessionDependencies;

    constructor(dependencies: CompleteUploadSessionDependencies) {
        this.dependencies = dependencies;
    }

    async execute(command: CompleteUploadSessionCommand): Promise<CompleteUploadSessionResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const uploadId = UploadId.from(command.uploadId);
        const prepared = await this.prepare(applicationId, uploadId);
        if (!prepared.ok) {
            return prepared;
        }

        return this.finalize(applicationId, uploadId);
    }

    private async prepare(
        applicationId: ApplicationId,
        uploadId: UploadId
    ): Promise<Result<null, CompleteUploadSessionError>> {
        const {
            dbTransaction,
            idGenerator,
            storageGeneratorService,
            storageHandlerService,
            utcDateService,
        } = this.dependencies;

        return dbTransaction.execute(
            async ({ uploadSessionsRepository, uploadSessionFileChunksRepository }) => {
                const upload = await uploadSessionsRepository.findByIdForUpdate(
                    applicationId,
                    uploadId
                );
                if (!upload) return failure(UPLOAD_SESSION_NOT_FOUND);

                const status = upload.status.value;
                if (
                    status === UPLOAD_SESSION_STATUS.COMMITTING ||
                    status === UPLOAD_SESSION_STATUS.COMPLETED
                ) {
                    return success(null);
                }
                if (
                    (status !== UPLOAD_SESSION_STATUS.CREATED &&
                        status !== UPLOAD_SESSION_STATUS.UPLOADING) ||
                    upload.expiresAt <= utcDateService.now()
                ) {
                    return failure(UPLOAD_CANNOT_BE_COMPLETED);
                }

                const partCount = await countCompleteParts(
                    upload,
                    uploadSessionFileChunksRepository
                );
                if (partCount === null) {
                    return failure(UPLOAD_PARTS_INCOMPLETE);
                }

                try {
                    const evidence = await storageHandlerService.prepareUpload(
                        uploadId.value,
                        partCount
                    );
                    if (evidence.sizeBytes !== upload.totalSizeBytes.value) {
                        return failure(UPLOAD_PARTS_INCOMPLETE);
                    }
                    upload.beginCompletion(
                        FilePublicationMetadata.from({
                            fileId: idGenerator.generate(),
                            objectId: storageGeneratorService.generateObjectId(),
                            checksum: evidence.checksumSha256,
                        })
                    );
                } catch (error) {
                    if (error instanceof StorageEngineUploadPartsMissingError) {
                        return failure(UPLOAD_PARTS_INCOMPLETE);
                    }
                    throw error;
                }

                // Commit the evidence and destination before publication can remove staged data.
                await uploadSessionsRepository.update({ applicationId }, upload);
                return success(null);
            }
        );
    }

    private async finalize(
        applicationId: ApplicationId,
        uploadId: UploadId
    ): Promise<CompleteUploadSessionResult> {
        const {
            dbTransaction,
            idGenerator,
            storageGeneratorService,
            storageHandlerService,
            utcDateService,
        } = this.dependencies;

        return dbTransaction.execute(
            async ({ applicationsRepository, filesRepository, uploadSessionsRepository }) => {
                const application = await applicationsRepository.findByIdForUpdate(applicationId);
                if (application?.status.value !== APPLICATION_STATUS.ACTIVE) {
                    return failure(UPLOAD_SESSION_NOT_FOUND);
                }
                const upload = await uploadSessionsRepository.findByIdForUpdate(
                    applicationId,
                    uploadId
                );
                if (!upload) {
                    return failure(UPLOAD_SESSION_NOT_FOUND);
                }

                const filePublicationMetadata = upload.filePublicationMetadata.value;
                if (!filePublicationMetadata) {
                    return failure(UPLOAD_CANNOT_BE_COMPLETED);
                }

                const fileId = FileId.from(filePublicationMetadata.fileId);
                if (upload.status.value === UPLOAD_SESSION_STATUS.COMMITTING) {
                    const sizeBytes = upload.totalSizeBytes.value;
                    const reservedBytes = application.reservedBytes.value - sizeBytes;
                    if (reservedBytes < 0n) {
                        throw new Error(
                            'Upload reservation is missing from application accounting'
                        );
                    }

                    const objectName = storageGeneratorService.generateFinalSystemObjectId(
                        filePublicationMetadata.objectId,
                        fileId.value
                    );
                    await storageHandlerService.releaseUpload(uploadId.value, objectName, {
                        sizeBytes,
                        checksumSha256: filePublicationMetadata.checksum,
                    });

                    const scope = { applicationId, workspaceId: upload.workspaceId };
                    const file = File.create(
                        {
                            ...scope,
                            id: fileId,
                            objectId: ObjectId.from(filePublicationMetadata.objectId),
                            name: upload.name,
                            namespace: upload.namespace,
                            mimeType: upload.mimeType,
                            extension: upload.extension,
                            checksum: Checksum.from(filePublicationMetadata.checksum),
                            metadata: upload.metadata,
                            sizeBytes: SizeBytes.from(sizeBytes),
                            status: Status.from(FILE_STATUS.READY),
                        },
                        { idGenerator, fileNameGenerator: storageGeneratorService, utcDateService }
                    );
                    await filesRepository.insert(scope, file);
                    await applicationsRepository.updateReservedBytes(
                        applicationId,
                        ReservedBytes.from(reservedBytes)
                    );
                    await applicationsRepository.updateUsedBytes(
                        applicationId,
                        UsedBytes.from(application.usedBytes.value + sizeBytes)
                    );
                    upload.complete(utcDateService);
                    await uploadSessionsRepository.update({ applicationId }, upload);
                }

                const file = await filesRepository.findByIdForApplication(applicationId, fileId);

                return file ? success(toFileDTO(file)) : failure(UPLOAD_CANNOT_BE_COMPLETED);
            }
        );
    }
}
