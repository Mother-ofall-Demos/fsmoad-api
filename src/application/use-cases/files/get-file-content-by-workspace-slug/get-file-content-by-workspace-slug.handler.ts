import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Extension } from '../../../../domain/value-objects/file/extension.vo.ts';
import { Name } from '../../../../domain/value-objects/name.vo.ts';
import { Slug as WorkspaceSlug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import { readFileContent } from '../../../shared/read-file-content.ts';
import type { GetFileContentByWorkspaceSlugCommand } from './get-file-content-by-workspace-slug.command.ts';
import {
    FILE_NAME_AMBIGUOUS,
    type GetFileContentByWorkspaceSlugResult,
} from './get-file-content-by-workspace-slug.result.ts';
import type { GetFileContentByWorkspaceSlugUseCase } from './get-file-content-by-workspace-slug.usecase.ts';

export class GetFileContentByWorkspaceSlugHandler implements GetFileContentByWorkspaceSlugUseCase {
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
        command: GetFileContentByWorkspaceSlugCommand
    ): Promise<GetFileContentByWorkspaceSlugResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const workspaceSlug = WorkspaceSlug.from(command.workspaceSlug);

        // Splitting on a string always produces at least one part.
        const fileNameParts = command.fileName.split('.');
        const extension = Extension.from(fileNameParts.pop()!);
        const name = Name.from(fileNameParts.join('.'));

        const workspace = await this.workspacesRepository.getBySlug(applicationId, workspaceSlug);
        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        const matches = await this.filesRepository.findByWorkspaceSlugAndFileName(
            applicationId,
            workspace.slug,
            name,
            extension
        );
        if (matches.length > 1) {
            return failure(FILE_NAME_AMBIGUOUS);
        }

        const [file] = matches;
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
