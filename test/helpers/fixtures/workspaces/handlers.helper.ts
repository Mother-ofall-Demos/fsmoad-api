import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import type { CreateWorkspaceCommand } from '../../../../src/application/use-cases/workspaces/create-workspace/create-workspace.command.ts';
import { CreateWorkspaceHandler } from '../../../../src/application/use-cases/workspaces/create-workspace/create-workspace.handler.ts';
import { DeleteWorkspaceByIdHandler } from '../../../../src/application/use-cases/workspaces/delete-workspace-by-id/delete-workspace-by-id.handler.ts';
import { GetWorkspaceByIdHandler } from '../../../../src/application/use-cases/workspaces/get-workspace-by-id/get-workspace-by-id.handler.ts';
import { GetWorkspaceNameExistsHandler } from '../../../../src/application/use-cases/workspaces/get-workspace-name-exists/get-workspace-name-exists.handler.ts';
import { GetWorkspaceSlugExistsHandler } from '../../../../src/application/use-cases/workspaces/get-workspace-slug-exists/get-workspace-slug-exists.handler.ts';
import { UpdateWorkspaceByIdHandler } from '../../../../src/application/use-cases/workspaces/update-workspace-by-id/update-workspace-by-id.handler.ts';
import { UpdateWorkspaceNameHandler } from '../../../../src/application/use-cases/workspaces/update-workspace-name/update-workspace-name.handler.ts';
import { UpdateWorkspaceSlugHandler } from '../../../../src/application/use-cases/workspaces/update-workspace-slug/update-workspace-slug.handler.ts';
import { NameGeneratorService } from '../../../../src/infrastructure/runtime/naming/name-generator.service.ts';
import { SlugGeneratorService } from '../../../../src/infrastructure/runtime/naming/slug-generator.service.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createWorkspace } from '../../factories/workspace.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockUploadSessionsRepository } from '../../repositories/upload-sessions.helper.ts';
import { createMockWorkspacesRepository } from '../../repositories/workspaces.helper.ts';
import { createMockDigitsGenerator } from '../../services/digits-generator.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockLocalStorageEngineService } from '../../services/local-storage-engine.helper.ts';
import { createMockStorageLock } from '../../services/storage-lock.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import { createHandlerFixture } from '../../shared/handler-fixture.helper.ts';

export function createDeleteWorkspaceByIdFixture() {
    const workspace = createWorkspace();
    const application = createApplication({ id: workspace.applicationId.value, usedBytes: '100' });
    const destination = createWorkspace({ id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102' });
    const workspacesRepository = createMockWorkspacesRepository();
    const filesRepository = createMockFilesRepository();
    const uploadSessionsRepository = createMockUploadSessionsRepository();
    const applicationsRepository = createMockApplicationsRepository();
    const storageLock = createMockStorageLock();
    const events: string[] = [];
    const storageHandlerService = createMockLocalStorageEngineService();
    const digitsGenerator = createMockDigitsGenerator('1234');
    const now = new Date('2026-11-12T10:00:00.000Z');
    applicationsRepository.findByIdForUpdate.mockResolvedValue(application);
    workspacesRepository.findByIdForUpdate.mockResolvedValue(workspace);
    workspacesRepository.findById.mockResolvedValue(destination);
    filesRepository.listAllForUpdate.mockResolvedValue([]);
    filesRepository.updateDetails.mockImplementation(async (_scope, file) => file);
    const handler = new DeleteWorkspaceByIdHandler({
        dbTransaction: createMockDbTransaction(
            {
                applicationsRepository,
                filesRepository,
                uploadSessionsRepository,
                storageLock,
                workspacesRepository,
                utcDateService: createMockUtcDateService(() => now),
            },
            events
        ),
        digitsGenerator,
        storageGeneratorService: new StorageGeneratorService(),
        storageHandlerService,
    });
    const command = {
        applicationId: workspace.applicationId.value.toUpperCase(),
        workspaceId: workspace.id.value.toUpperCase(),
        force: true,
        moveFilesTo: null,
        autoConfigureConflictedFilenames: false,
    };
    const moveCommand = {
        ...command,
        force: false,
        moveFilesTo: destination.id.value.toUpperCase(),
    };
    return {
        workspace,
        destination,
        workspacesRepository,
        filesRepository,
        uploadSessionsRepository,
        applicationsRepository,
        storageLock,
        storageHandlerService,
        digitsGenerator,
        now,
        events,
        handler,
        command,
        moveCommand,
        scope: { applicationId: workspace.applicationId, workspaceId: workspace.id },
    };
}

export function createGetWorkspaceByIdFixture() {
    return createHandlerFixture(GetWorkspaceByIdHandler, createWorkspaceDependencies());
}

export function createWorkspaceExistsFixture<TDetails extends object, THandler>(
    Handler: new (dependencies: ReturnType<typeof createWorkspaceDependencies>) => THandler,
    details: TDetails
) {
    const dependencies = createWorkspaceDependencies();
    const command = {
        applicationId: dependencies.workspace.applicationId.value.toUpperCase(),
        ...details,
    };
    return { ...createHandlerFixture(Handler, dependencies), command };
}

export function createGetWorkspaceNameExistsFixture() {
    return createWorkspaceExistsFixture(GetWorkspaceNameExistsHandler, { name: 'test-name' });
}

export function createGetWorkspaceSlugExistsFixture() {
    return createWorkspaceExistsFixture(GetWorkspaceSlugExistsHandler, { slug: 'test-slug' });
}

export function createUpdateWorkspaceByIdFixture() {
    const dependencies = createWorkspaceUpdateDependencies();
    const { workspace, applicationsRepository, workspacesRepository, now } = dependencies;
    const handler = new UpdateWorkspaceByIdHandler({
        applicationsRepository,
        workspacesRepository,
        utcDateService: { now },
    });
    const command = {
        applicationId: workspace.applicationId.value.toUpperCase(),
        workspaceId: workspace.id.value.toUpperCase(),
        title: 'Updated title',
        description: 'Updated description',
        name: 'updated-name',
        slug: 'updated-slug',
    };
    return { workspace, applicationsRepository, workspacesRepository, now, handler, command };
}

export function createWorkspaceNamingFixture<TDetails extends object, THandler>(
    Handler: new (
        dependencies: ReturnType<typeof createWorkspaceUpdateDependencies> & {
            digitsGenerator: ReturnType<typeof createMockDigitsGenerator>;
        }
    ) => THandler,
    details: TDetails
) {
    const dependencies = createWorkspaceUpdateDependencies();
    const { workspace, applicationsRepository, workspacesRepository, now } = dependencies;
    const digitsGenerator = createMockDigitsGenerator('0042');
    const handler = new Handler({ ...dependencies, digitsGenerator });
    const command = {
        applicationId: workspace.applicationId.value.toUpperCase(),
        workspaceId: workspace.id.value.toUpperCase(),
        ...details,
        autoConfigure: false,
    };
    return {
        workspace,
        applicationsRepository,
        workspacesRepository,
        now,
        digitsGenerator,
        handler,
        command,
    };
}

export function createUpdateWorkspaceNameFixture() {
    return createWorkspaceNamingFixture(UpdateWorkspaceNameHandler, { name: 'updated-name' });
}

export function createUpdateWorkspaceSlugFixture() {
    return createWorkspaceNamingFixture(UpdateWorkspaceSlugHandler, { slug: 'updated-slug' });
}

export function createWorkspaceDependencies() {
    const workspace = createWorkspace();
    const applicationsRepository = createMockApplicationsRepository();
    const workspacesRepository = createMockWorkspacesRepository();
    applicationsRepository.findById.mockResolvedValue(
        createApplication({ id: workspace.applicationId.value })
    );
    return { workspace, applicationsRepository, workspacesRepository };
}

export function createWorkspaceUpdateDependencies() {
    const dependencies = createWorkspaceDependencies();
    const { workspace, workspacesRepository } = dependencies;
    const utcDateService = createMockUtcDateService(() => new Date('2026-11-10T10:00:00.000Z'));
    const { now } = utcDateService;
    workspacesRepository.findById.mockResolvedValue(workspace);
    workspacesRepository.update.mockImplementation(async (_applicationId, item) => item);
    return { ...dependencies, now, utcDateService };
}

const applicationId = 'a6ad246a-b689-423f-a2f4-fb0f70c67ab9';

const workspaceId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

const instant = new Date('2026-11-07T10:00:00Z');

export function createWorkspaceHandlerFixture() {
    const applicationsRepository = createMockApplicationsRepository();
    const workspacesRepository = createMockWorkspacesRepository();
    const nameGenerator = new NameGeneratorService();
    const slugGenerator = new SlugGeneratorService();
    const digitsGenerator = createMockDigitsGenerator('0042');
    const idGenerator = createMockIdGenerator(() => workspaceId);
    const utcDateService = createMockUtcDateService(() => instant);
    applicationsRepository.findById.mockResolvedValue(createApplication({ id: applicationId }));
    workspacesRepository.insert.mockImplementation(async (_id, workspace) => workspace);
    const handler = new CreateWorkspaceHandler({
        applicationsRepository,
        workspacesRepository,
        nameGenerator,
        slugGenerator,
        digitsGenerator,
        idGenerator,
        utcDateService,
    });
    const command: CreateWorkspaceCommand = {
        workspaceData: {
            applicationId: applicationId.toUpperCase(),
            title: 'My Title',
            description: 'Description',
            name: 'given-name',
            slug: 'given-slug',
        },
        settings: { autoGenerateName: false, autoGenerateSlug: false },
    };
    return {
        handler,
        command,
        applicationsRepository,
        workspacesRepository,
        nameGenerator,
        slugGenerator,
        digitsGenerator,
        idGenerator,
    };
}

export { instant, workspaceId };
