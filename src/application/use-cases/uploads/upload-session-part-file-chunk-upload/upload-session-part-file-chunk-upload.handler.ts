import { MAXIMUM_FILE_CHUNK_SIZE_BYTES } from '../../../../domain/constants/upload-session.constants.ts';
import type { UpdateSessionFileChunk } from '../../../../domain/entities/upload-session/file-chunk.entity.ts';
import type { UploadSession } from '../../../../domain/entities/upload-session/session.entity.ts';
import { StorageEngineObjectNotFoundError } from '../../../../domain/errors/storage-engine.errors.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { failure, type Result, success } from '../../../../domain/shared/result.shared.ts';
import { UPLOAD_SESSION_CHUNK_STATUS } from '../../../../domain/types/upload-session/file-chunk-status.types.ts';
import { UPLOAD_SESSION_STATUS } from '../../../../domain/types/upload-session/session-status.types.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as UploadSessionPartId } from '../../../../domain/value-objects/upload-session/chunk-id.vo.ts';
import { InitialByte } from '../../../../domain/value-objects/upload-session/initial-byte.vo.ts';
import { PartSign } from '../../../../domain/value-objects/upload-session/part-sign.vo.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { toUploadSessionFileChunkDTO } from '../../../dtos/upload-session/file-chunk.dto.ts';
import {
    UPLOAD_SESSION_NOT_FOUND,
    UPLOAD_SESSION_PART_NOT_FOUND,
} from '../../../responses/upload-sessions.responses.ts';
import { plannedPart, plannedPartNumber } from '../../../shared/upload-part-plan.ts';
import type { UploadSessionPartFileChunkUploadCommand } from './upload-session-part-file-chunk-upload.command.ts';
import {
    INVALID_UPLOAD_SESSION_PART,
    UPLOAD_SESSION_CANNOT_ACCEPT_PART,
    UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED,
    UPLOAD_SESSION_PART_CONTENT_CONFLICT,
    type UploadSessionPartFileChunkUploadResult,
} from './upload-session-part-file-chunk-upload.result.ts';
import type { UploadSessionPartFileChunkUploadUseCase } from './upload-session-part-file-chunk-upload.usecase.ts';

interface UploadPartRepositories {
    uploadSessionsRepository: UploadSessionsRepositoryPort;
    uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
}

interface UploadPartDependencies {
    dbTransaction: DbTransactionPort<UploadPartRepositories>;
    storageHandlerService: StorageEnginePort;
    storageGeneratorService: StorageGeneratorPort;
    utcDateService: UtcDatePort;
}

interface UploadPartPersistence {
    upload: UploadSession;
    chunk: UpdateSessionFileChunk;
    isNew: boolean;
    chunkData: Buffer;
    existing: Buffer | null;
}

type UploadPartMetadataResult = Result<
    Pick<UploadPartPersistence, 'chunk' | 'isNew'>,
    typeof INVALID_UPLOAD_SESSION_PART | typeof UPLOAD_SESSION_PART_NOT_FOUND
>;

export class UploadSessionPartFileChunkUploadHandler implements UploadSessionPartFileChunkUploadUseCase {
    private readonly dependencies: UploadPartDependencies;

    constructor(dependencies: UploadPartDependencies) {
        this.dependencies = dependencies;
    }

    async execute(
        command: UploadSessionPartFileChunkUploadCommand
    ): Promise<UploadSessionPartFileChunkUploadResult> {
        const { dbTransaction, utcDateService } = this.dependencies;

        return dbTransaction.execute(
            async ({
                uploadSessionsRepository,
                uploadSessionFileChunksRepository,
            }): Promise<UploadSessionPartFileChunkUploadResult> => {
                const applicationId = ApplicationId.from(command.applicationId);
                const uploadSessionId = UploadSessionId.from(command.uploadSessionId);
                // Serialize parts, completion, and retries before inspecting or writing staging.
                const upload = await uploadSessionsRepository.findByIdForUpdate(
                    applicationId,
                    uploadSessionId
                );
                if (!upload) {
                    return failure(UPLOAD_SESSION_NOT_FOUND);
                }
                if (
                    (upload.status.value !== UPLOAD_SESSION_STATUS.CREATED &&
                        upload.status.value !== UPLOAD_SESSION_STATUS.UPLOADING) ||
                    upload.expiresAt <= utcDateService.now()
                ) {
                    return failure(UPLOAD_SESSION_CANNOT_ACCEPT_PART);
                }
                if (!this.isValidPartData(command)) {
                    return failure(INVALID_UPLOAD_SESSION_PART);
                }

                const partMetadata = await this.getPartMetadata(
                    command,
                    upload,
                    uploadSessionFileChunksRepository
                );
                if (!partMetadata.ok) {
                    return partMetadata;
                }
                const { chunk, isNew } = partMetadata.value;
                if (chunk.status.value === UPLOAD_SESSION_CHUNK_STATUS.ABORTED) {
                    return failure(UPLOAD_SESSION_CANNOT_ACCEPT_PART);
                }
                if (
                    chunk.status.value === UPLOAD_SESSION_CHUNK_STATUS.FAILED &&
                    !command.retryFailureAttempt
                ) {
                    return failure(UPLOAD_SESSION_CHUNK_FAILED_RETRY_REQUIRED);
                }

                const size = BigInt(command.chunkData.length);
                if (!this.hasValidPartMetadata(chunk, upload.totalSizeBytes.value, size)) {
                    return failure(INVALID_UPLOAD_SESSION_PART);
                }

                const objectName = chunk.objectId.value;
                let existing = await this.readStagedPart(objectName);
                if (existing && !existing.equals(command.chunkData)) {
                    // A completed part's acknowledged bytes must survive retries and rollback.
                    if (
                        chunk.status.value === UPLOAD_SESSION_CHUNK_STATUS.COMPLETED ||
                        !command.retryFailureAttempt
                    ) {
                        return failure(UPLOAD_SESSION_PART_CONTENT_CONFLICT);
                    }
                    await this.removeStagedPart(objectName);
                    existing = null;
                }

                return this.persistPart(
                    { upload, chunk, isNew, chunkData: command.chunkData, existing },
                    { uploadSessionsRepository, uploadSessionFileChunksRepository }
                );
            }
        );
    }

    private async getPartMetadata(
        command: UploadSessionPartFileChunkUploadCommand,
        upload: UploadSession,
        uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort
    ): Promise<UploadPartMetadataResult> {
        const uploadId = upload.id;
        let chunk: UpdateSessionFileChunk | null;
        let identifier: { partNumber?: number; partId?: string; partOffset?: bigint };

        if (command.partNumber !== undefined && PartSign.isValid(command.partNumber)) {
            identifier = { partNumber: command.partNumber };
            chunk = await uploadSessionFileChunksRepository.findByPartSign(
                uploadId,
                PartSign.from(command.partNumber)
            );
        } else if (command.partId !== undefined && UploadSessionPartId.isValid(command.partId)) {
            const partId = UploadSessionPartId.from(command.partId);
            identifier = { partId: partId.value };
            chunk = await uploadSessionFileChunksRepository.findById(uploadId, partId);
        } else if (command.partOffset !== undefined && InitialByte.isValid(command.partOffset)) {
            identifier = { partOffset: command.partOffset };
            chunk = await uploadSessionFileChunksRepository.findByPartOffset(
                uploadId,
                InitialByte.from(command.partOffset)
            );
        } else {
            return failure(INVALID_UPLOAD_SESSION_PART);
        }

        if (chunk) return success({ chunk, isNew: false });
        const number = upload.partsOnDemand.value ? plannedPartNumber(upload, identifier) : null;
        if (number === null) return failure(UPLOAD_SESSION_PART_NOT_FOUND);
        return success({
            chunk: plannedPart(upload, number, this.dependencies.storageGeneratorService),
            isNew: true,
        });
    }

    private async persistPart(
        { upload, chunk, isNew, chunkData, existing }: UploadPartPersistence,
        { uploadSessionsRepository, uploadSessionFileChunksRepository }: UploadPartRepositories
    ): Promise<UploadSessionPartFileChunkUploadResult> {
        const { storageHandlerService, utcDateService } = this.dependencies;
        const objectName = chunk.objectId.value;

        // Reuse identical staging left by an interrupted attempt or uncertain commit.
        // Never remove it after execute rejects: the database commit may have succeeded.
        let written = false;
        try {
            if (!existing) {
                await storageHandlerService.write(chunkData, objectName, 'staging');
                written = true;
            }
            if (chunk.status.value === UPLOAD_SESSION_CHUNK_STATUS.COMPLETED) {
                return success(toUploadSessionFileChunkDTO(chunk));
            }

            chunk.complete(utcDateService);
            upload.recordChunkUpload(chunk, utcDateService);
            const persisted = isNew
                ? await uploadSessionFileChunksRepository.insert(upload.id, chunk)
                : await uploadSessionFileChunksRepository.update(upload.id, chunk);
            await uploadSessionsRepository.update({ applicationId: upload.applicationId }, upload);
            return success(toUploadSessionFileChunkDTO(persisted));
        } catch (error) {
            // Compensate only this attempt's successful write while holding the row lock.
            if (written) {
                await this.removeStagedPart(objectName).catch((cleanupError: unknown) => {
                    throw new AggregateError(
                        [error, cleanupError],
                        'Upload part persistence and staging cleanup failed'
                    );
                });
            }
            throw error;
        }
    }

    private isValidPartData(command: UploadSessionPartFileChunkUploadCommand): boolean {
        return (
            Buffer.isBuffer(command.chunkData) &&
            command.chunkData.length > 0 &&
            command.chunkData.length <= MAXIMUM_FILE_CHUNK_SIZE_BYTES
        );
    }

    private hasValidPartMetadata(
        chunk: UpdateSessionFileChunk,
        totalSizeBytes: bigint,
        size: bigint
    ): boolean {
        return (
            chunk.lastByte.value - chunk.initialByte.value === size &&
            chunk.lastByte.value <= totalSizeBytes &&
            chunk.totalCommittedOffset.value <= size &&
            (chunk.status.value !== UPLOAD_SESSION_CHUNK_STATUS.COMPLETED ||
                (chunk.totalCommittedOffset.value === size && chunk.completedAt !== null))
        );
    }

    private async readStagedPart(objectName: string): Promise<Buffer | null> {
        try {
            return await this.dependencies.storageHandlerService.read(objectName, 'staging');
        } catch (error) {
            if (error instanceof StorageEngineObjectNotFoundError) {
                return null;
            }
            throw error;
        }
    }

    private async removeStagedPart(objectName: string): Promise<void> {
        try {
            await this.dependencies.storageHandlerService.remove(objectName, 'staging');
        } catch (error) {
            if (error instanceof StorageEngineObjectNotFoundError) {
                return;
            }
            throw error;
        }
    }
}
