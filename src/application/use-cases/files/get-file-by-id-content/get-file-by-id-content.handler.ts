import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import { readFileContent } from '../../../shared/read-file-content.ts';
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

        return readFileContent({
            file,
            range: command.range,
            disposition: command.disposition,
            storageGeneratorService: this.storageGeneratorService,
            storageHandlerService: this.storageHandlerService,
        });
    }
}
