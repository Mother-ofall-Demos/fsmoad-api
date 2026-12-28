import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { Name } from '../../../../domain/value-objects/name.vo.ts';
import { Slug as WorkspaceSlug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import { readFileContent } from '../../../shared/read-file-content.ts';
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

        return readFileContent({
            file,
            range: command.range,
            disposition: command.disposition,
            storageGeneratorService: this.storageGeneratorService,
            storageHandlerService: this.storageHandlerService,
        });
    }
}
