import { STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES } from '../../../../domain/constants/storage-engine/handler.constants.ts';
import { StorageEngineInvalidByteRangeError } from '../../../../domain/errors/storage-engine.errors.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { Name } from '../../../../domain/value-objects/name.vo.ts';
import { Slug as WorkspaceSlug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { toFileContentDTO } from '../../../dtos/file/content/file-content.dto.ts';
import {
    FILE_CONTENT_BYTE_RANGE_INVALID,
    FILE_CONTENT_BYTE_RANGE_REQUIRED,
    FILE_NOT_FOUND,
    INSUFFICIENT_FILE_BYTES,
} from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import { readFileContentRange } from '../../../shared/read-file-content-range.ts';
import type { GetFileContentByWorkspacePathCommand } from './get-file-content-by-workspace-path.command.ts';
import type { GetFileContentByWorkspacePathResult } from './get-file-content-by-workspace-path.result.ts';
import type { GetFileContentByWorkspacePathUseCase } from './get-file-content-by-workspace-path.usecase.ts';

const FILE_NAME_SEPARATOR = '.';

export class GetFileContentByWorkspacePathHandler implements GetFileContentByWorkspacePathUseCase {
    private readonly filesRepository: FilesRepositoryPort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly storageHandlerService: StorageEnginePort;

    constructor({
        filesRepository,
        workspacesRepository,
        storageGeneratorService,
        storageHandlerService,
    }: {
        filesRepository: FilesRepositoryPort;
        workspacesRepository: WorkspacesRepositoryPort;
        storageGeneratorService: StorageGeneratorPort;
        storageHandlerService: StorageEnginePort;
    }) {
        this.filesRepository = filesRepository;
        this.workspacesRepository = workspacesRepository;
        this.storageGeneratorService = storageGeneratorService;
        this.storageHandlerService = storageHandlerService;
    }

    async execute(
        command: GetFileContentByWorkspacePathCommand
    ): Promise<GetFileContentByWorkspacePathResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const workspaceSlug = WorkspaceSlug.from(command.workspaceSlug);
        const namespace = Namespace.from(command.namespace);

        // Splitting on a string always produces at least one part.
        const fileNameParts = command.fileName.split(FILE_NAME_SEPARATOR);
        const fileExtension = Extension.from(fileNameParts.pop()!);
        const fileName = Name.from(fileNameParts.join(FILE_NAME_SEPARATOR));

        // get the workspace by applicationId and workspaceSlug
        const workspace = await this.workspacesRepository.getBySlug(applicationId, workspaceSlug);
        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        // retrieve file here
        const file = await this.filesRepository.findByWorkspaceAndPath(
            applicationId,
            workspace.id,
            namespace,
            fileName,
            fileExtension
        );
        if (!file || !file.isAvailable()) {
            return failure(FILE_NOT_FOUND);
        }

        if (
            file.sizeBytes.value > BigInt(STORAGE_ENGINE_MAX_READ_RANGE_SIZE_BYTES) &&
            !command.range
        ) {
            return failure(FILE_CONTENT_BYTE_RANGE_REQUIRED);
        }

        // get the object name here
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

        // retrieve the file from the storage engine - content buffer
        const contentBuffer = await this.storageHandlerService.read(objectName, 'objects');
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
