import { STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES } from '../../../../domain/constants/storage-engine/handler.constants.ts';
import { StorageEngineInvalidByteRangeError } from '../../../../domain/errors/storage-engine.errors.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toFileContentDTO } from '../../../dtos/file/content/file-content.dto.ts';
import {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../../../responses/files.responses.ts';
import { readFileContentRange } from '../../../shared/read-file-content-range.ts';
import type { GetFileByIdContentCommand } from './get-file-by-id-content.command.ts';
import type { GetFileByIdContentResult } from './get-file-by-id-content.result.ts';
import type { GetFileByIdContentUseCase } from './get-file-by-id-content.usecase.ts';

export class GetFileByIdContentHandler implements GetFileByIdContentUseCase {
    private readonly filesRepository: FilesRepositoryPort;
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly storageHandlerService: StorageEnginePort;

    constructor({
        filesRepository,
        storageGeneratorService,
        storageHandlerService,
    }: {
        filesRepository: FilesRepositoryPort;
        storageGeneratorService: StorageGeneratorPort;
        storageHandlerService: StorageEnginePort;
    }) {
        this.filesRepository = filesRepository;
        this.storageGeneratorService = storageGeneratorService;
        this.storageHandlerService = storageHandlerService;
    }

    async execute(command: GetFileByIdContentCommand): Promise<GetFileByIdContentResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const fileId = FileId.from(command.fileId);

        const lookup =
            command.workspaceId === undefined
                ? this.filesRepository.findByIdForApplication(applicationId, fileId)
                : this.filesRepository.findById(
                      { applicationId, workspaceId: WorkspaceId.from(command.workspaceId) },
                      fileId
                  );
        const file = await lookup;

        // check that file exists and the file is available to be used
        if (!file || !file.isAvailable()) {
            return failure(FILE_NOT_FOUND);
        }

        if (
            file.sizeBytes.value > BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES) &&
            !command.range
        ) {
            return failure(FILE_CONTENT_BYTE_RANGE_REQUIRED);
        }

        const objectName = this.storageGeneratorService.generateFinalSystemObjectId(
            file.objectId.value,
            file.id.value
        );
        if (command.range) {
            try {
                const filePart = await readFileContentRange({
                    file,
                    objectName,
                    range: command.range,
                    disposition: command.disposition,
                    storageHandlerService: this.storageHandlerService,
                });
                return success(filePart);
            } catch (error) {
                if (error instanceof StorageEngineInvalidByteRangeError) {
                    return failure(FILE_CONTENT_BYTE_RANGE_INVALID);
                }

                throw error;
            }
        }
        const contentBuffer = await this.storageHandlerService.read(objectName, 'objects');

        // check if contentBuffer is null or empty
        if (!contentBuffer) {
            return failure(FILE_NOT_FOUND);
        }

        // check if the bytes of buffer and metadata length match
        if (BigInt(contentBuffer.length) !== file.sizeBytes.value) {
            return failure(INSUFFICIENT_FILE_BYTES);
        }

        return success(
            toFileContentDTO({
                fileBuffer: contentBuffer,
                mimeType: file.mimeType.value,
                sizeBytes: file.sizeBytes.value,
                fileName: file.name.value,
                fileExtension: file.extension.value,
                disposition: command.disposition,
            })
        );
    }
}
