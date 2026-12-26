import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { GetFileByIdContentHandler } from '../../../../src/application/use-cases/files/get-file-by-id-content/get-file-by-id-content.handler.ts';
import { GetFileContentByWorkspacePathHandler } from '../../../../src/application/use-cases/files/get-file-content-by-workspace-path/get-file-content-by-workspace-path.handler.ts';
import { GetFileContentByWorkspaceSlugHandler } from '../../../../src/application/use-cases/files/get-file-content-by-workspace-slug/get-file-content-by-workspace-slug.handler.ts';
import type { File } from '../../../../src/domain/entities/file/file.entity.ts';
import { createFile } from '../../factories/file.helper.ts';
import { createWorkspace } from '../../factories/workspace.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockWorkspacesRepository } from '../../repositories/workspaces.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';

export function createFileContentDependencies() {
    const filesRepository = createMockFilesRepository();
    const storageHandlerService = createMockLocalStorageEngineService();
    return {
        filesRepository,
        storageHandlerService,
        storageGeneratorService: new StorageGeneratorService(),
        read: storageHandlerService.read,
        readRange: storageHandlerService.readRange,
    };
}

export function createFileContentData(namespace = 'documents') {
    const workspace = createWorkspace({ slug: 'planning' });
    const file = createFile({
        applicationId: workspace.applicationId.value,
        workspaceId: workspace.id.value,
        name: 'project-plan',
        namespace,
        sizeBytes: 4n,
    });
    return { file, workspace };
}

export function createFileContentHandlerFixture<
    TDependencies extends ReturnType<typeof createFileContentDependencies>,
    THandler,
>(Handler: new (dependencies: NoInfer<TDependencies>) => THandler, dependencies: TDependencies) {
    const { filesRepository, storageHandlerService } = dependencies;
    return {
        handler: new Handler(dependencies),
        filesRepository,
        read: storageHandlerService.read,
        readRange: storageHandlerService.readRange,
    };
}

export function createGetFileByIdContentFixture(storedFile = createFile({ sizeBytes: 4n })) {
    const dependencies = createFileContentDependencies();
    dependencies.filesRepository.findByIdForApplication.mockResolvedValue(storedFile);
    return createFileContentHandlerFixture(GetFileByIdContentHandler, dependencies);
}

export function createWorkspaceFileContentFixture<THandler>(
    Handler: new (
        dependencies: ReturnType<typeof createFileContentDependencies> & {
            workspacesRepository: ReturnType<typeof createMockWorkspacesRepository>;
        }
    ) => THandler,
    namespace: string,
    configure: (repository: ReturnType<typeof createMockFilesRepository>, file: File) => void,
    storedFile?: File
) {
    const { file, workspace } = createFileContentData(namespace);
    const workspacesRepository = createMockWorkspacesRepository();
    workspacesRepository.getBySlug.mockResolvedValue(workspace);
    const dependencies = createFileContentDependencies();
    configure(dependencies.filesRepository, storedFile ?? file);
    return {
        ...createFileContentHandlerFixture(Handler, { ...dependencies, workspacesRepository }),
        workspacesRepository,
    };
}

export function createGetFileContentByWorkspacePathFixture(storedFile?: File) {
    return createWorkspaceFileContentFixture(
        GetFileContentByWorkspacePathHandler,
        'engineering',
        (repository, file) => repository.findByWorkspaceAndPath.mockResolvedValue(file),
        storedFile
    );
}

export function createGetFileContentByWorkspaceSlugFixture(storedFile?: File) {
    return createWorkspaceFileContentFixture(
        GetFileContentByWorkspaceSlugHandler,
        'documents',
        (repository, file) => repository.findByWorkspaceSlugAndFileName.mockResolvedValue([file]),
        storedFile
    );
}
