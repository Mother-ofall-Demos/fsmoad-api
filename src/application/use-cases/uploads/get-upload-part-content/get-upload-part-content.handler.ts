import { FILE_CONTENT_BYTE_RANGE_MIME_TYPE } from '../../../../domain/constants/storage-engine/file-content.constants.ts';
import type { UpdateSessionFileChunk } from '../../../../domain/entities/upload-session/file-chunk.entity.ts';
import {
    StorageEngineInvalidByteRangeError,
    StorageEngineObjectNotFoundError,
} from '../../../../domain/errors/storage-engine.errors.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { UploadSessionFileChunksRepositoryPort } from '../../../../domain/ports/upload-session-file-chunks-repository.port.ts';
import type { UploadSessionsRepositoryPort } from '../../../../domain/ports/upload-sessions-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../domain/types/storage-engine/file-content-disposition.types.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { Id as UploadSessionPartId } from '../../../../domain/value-objects/upload-session/chunk-id.vo.ts';
import { PartSign } from '../../../../domain/value-objects/upload-session/part-sign.vo.ts';
import { Id as UploadSessionId } from '../../../../domain/value-objects/upload-session/session-id.vo.ts';
import { toFileContentDTO } from '../../../dtos/file/content/file-content.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import {
    UPLOAD_SESSION_NOT_FOUND,
    UPLOAD_SESSION_PART_NOT_FOUND,
} from '../../../responses/upload-sessions.responses.ts';
import type { GetUploadPartContentCommand } from './get-upload-part-content.command.ts';
import {
    FILE_CHUNK_CONFLICT,
    type GetUploadPartContentResult,
    UPLOAD_SESSION_NOT_COMPLETED,
} from './get-upload-part-content.result.ts';
import type { GetUploadPartContentUseCase } from './get-upload-part-content.usecase.ts';

export class GetUploadPartContentHandler implements GetUploadPartContentUseCase {
    private readonly filesRepository: FilesRepositoryPort;
    private readonly uploadSessionsRepository: UploadSessionsRepositoryPort;
    private readonly uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly storageHandlerService: StorageEnginePort;

    constructor({
        filesRepository,
        uploadSessionsRepository,
        uploadSessionFileChunksRepository,
        storageGeneratorService,
        storageHandlerService,
    }: {
        filesRepository: FilesRepositoryPort;
        uploadSessionsRepository: UploadSessionsRepositoryPort;
        uploadSessionFileChunksRepository: UploadSessionFileChunksRepositoryPort;
        storageGeneratorService: StorageGeneratorPort;
        storageHandlerService: StorageEnginePort;
    }) {
        this.filesRepository = filesRepository;
        this.uploadSessionsRepository = uploadSessionsRepository;
        this.uploadSessionFileChunksRepository = uploadSessionFileChunksRepository;
        this.storageGeneratorService = storageGeneratorService;
        this.storageHandlerService = storageHandlerService;
    }

    async execute(command: GetUploadPartContentCommand): Promise<GetUploadPartContentResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const uploadSessionId = UploadSessionId.from(command.uploadSessionId);

        const uploadSession = await this.uploadSessionsRepository.findById(
            { applicationId },
            uploadSessionId
        );
        if (!uploadSession) {
            return failure(UPLOAD_SESSION_NOT_FOUND);
        }
        if (!uploadSession.isCompleted()) {
            return failure(UPLOAD_SESSION_NOT_COMPLETED);
        }

        const chunk: UpdateSessionFileChunk | null = await this.resolveFileChunk(
            uploadSessionId,
            command
        );
        if (!chunk) {
            return failure(UPLOAD_SESSION_PART_NOT_FOUND);
        }

        const filePublicationMetadata = uploadSession.filePublicationMetadata.value;
        if (!filePublicationMetadata) {
            return failure(UPLOAD_SESSION_PART_NOT_FOUND);
        }
        const file = await this.filesRepository.findByIdForApplication(
            applicationId,
            FileId.from(filePublicationMetadata.fileId)
        );
        if (!file || !file.isAvailable()) {
            return failure(FILE_NOT_FOUND);
        }
        const sizeBytes = chunk.lastByte.value - chunk.initialByte.value;
        if (sizeBytes <= 0n || chunk.lastByte.value > uploadSession.totalSizeBytes.value) {
            return failure(FILE_CHUNK_CONFLICT);
        }

        const objectName = this.storageGeneratorService.generateFinalSystemObjectId(
            file.objectId.value,
            file.id.value
        );
        try {
            const fileStream = await this.storageHandlerService.readRange(objectName, 'objects', {
                initialByte: chunk.initialByte.value,
                lastByte: chunk.lastByte.value - 1n,
            });

            return success(
                toFileContentDTO({
                    fileBuffer: fileStream,
                    mimeType: FILE_CONTENT_BYTE_RANGE_MIME_TYPE,
                    sizeBytes,
                    fileName: uploadSession.name.value,
                    disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
                })
            );
        } catch (error) {
            if (error instanceof StorageEngineObjectNotFoundError) {
                return failure(UPLOAD_SESSION_PART_NOT_FOUND);
            }
            if (error instanceof StorageEngineInvalidByteRangeError) {
                return failure(FILE_CHUNK_CONFLICT);
            }
            throw error;
        }
    }

    private async resolveFileChunk(
        uploadSessionId: UploadSessionId,
        partIdentifier: { partNumber?: number; partId?: string }
    ): Promise<UpdateSessionFileChunk | null> {
        if (
            partIdentifier.partNumber !== undefined &&
            PartSign.isValid(partIdentifier.partNumber)
        ) {
            return await this.uploadSessionFileChunksRepository.findByPartSign(
                uploadSessionId,
                PartSign.from(partIdentifier.partNumber)
            );
        } else if (
            partIdentifier.partId !== undefined &&
            UploadSessionPartId.isValid(partIdentifier.partId)
        ) {
            return await this.uploadSessionFileChunksRepository.findById(
                uploadSessionId,
                UploadSessionPartId.from(partIdentifier.partId)
            );
        }
        return null;
    }
}
