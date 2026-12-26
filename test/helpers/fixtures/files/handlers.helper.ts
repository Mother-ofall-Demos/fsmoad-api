import { DeleteFileByIdHandler } from '../../../../src/application/use-cases/files/delete-file-by-id/delete-file-by-id.handler.ts';
import { GetAllApplicationFilesHandler } from '../../../../src/application/use-cases/files/get-all-application-files/get-all-application-files.handler.ts';
import { GetFileByIdHandler } from '../../../../src/application/use-cases/files/get-file-by-id/get-file-by-id.handler.ts';
import type { GetFileByIdContentHeadersCommand } from '../../../../src/application/use-cases/files/get-file-by-id-content-headers/get-file-by-id-content-headers.command.ts';
import { GetFileByIdContentHeadersHandler } from '../../../../src/application/use-cases/files/get-file-by-id-content-headers/get-file-by-id-content-headers.handler.ts';
import { UpdateFileByIdHandler } from '../../../../src/application/use-cases/files/update-file-by-id/update-file-by-id.handler.ts';
import { UpdateFileWorkspaceHandler } from '../../../../src/application/use-cases/files/update-file-workspace/update-file-workspace.handler.ts';
import { FILE_STATUS, type FileStatus } from '../../../../src/domain/types/file/status.type.ts';
import { FILE_CONTENT_DISPOSITION } from '../../../../src/domain/types/storage-engine/file-content-disposition.types.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createFile } from '../../factories/file.helper.ts';
import { createWorkspace } from '../../factories/workspace.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockWorkspacesRepository } from '../../repositories/workspaces.helper.ts';
import { createMockDigitsGenerator } from '../../services/digits-generator.helper.ts';
import {
    createFileCommand,
    createFileLookupDependencies,
    createFileMutationDependencies,
} from './dependencies.helper.ts';

export function createDeleteFileByIdFixture(status: FileStatus = FILE_STATUS.READY) {
    const file = createFile({ status });
    const { filesRepository } = createFileLookupDependencies(file, 'findByIdForUpdate');
    const events: string[] = [];
    const handler = new DeleteFileByIdHandler({
        dbTransaction: createMockDbTransaction({ filesRepository }, events),
    });
    const command = createFileCommand(file, { uppercase: true });
    return { file, filesRepository, events, handler, command };
}

export function createGetAllApplicationFilesFixture() {
    const filesRepository = createMockFilesRepository();

    return { filesRepository, handler: new GetAllApplicationFilesHandler({ filesRepository }) };
}

export function createGetFileByIdFixture() {
    const file = createFile({ workspace: createWorkspace() });
    const filesRepository = createMockFilesRepository();
    const handler = new GetFileByIdHandler({ filesRepository });
    const command = createFileCommand(file);
    return { file, filesRepository, handler, command };
}

export function createGetFileByIdContentHeadersFixture() {
    const file = createFile({ name: 'report-final' });
    const filesRepository = createMockFilesRepository();
    filesRepository.findByIdForApplication.mockResolvedValue(file);
    const handler = new GetFileByIdContentHeadersHandler({ filesRepository });
    const command: GetFileByIdContentHeadersCommand = {
        applicationId: file.applicationId.value,
        fileId: file.id.value,
        disposition: FILE_CONTENT_DISPOSITION.ATTACHMENT,
    };
    return { file, filesRepository, handler, command };
}

export function createUpdateFileByIdFixture() {
    const file = createFile({ workspace: createWorkspace() });
    const dependencies = createFileMutationDependencies(file, 'findByIdForUpdate');
    const {
        filesRepository,
        applicationsRepository,
        uploadSessionsRepository,
        now,
        utcDateService,
    } = dependencies;
    filesRepository.updateDetails.mockImplementation(async (_scope, updated) => updated);
    const events: string[] = [];
    const dbTransaction = createMockDbTransaction(
        {
            applicationsRepository,
            filesRepository,
            uploadSessionsRepository,
            utcDateService,
        },
        events
    );
    const handler = new UpdateFileByIdHandler({
        dbTransaction,
        digitsGenerator: createMockDigitsGenerator('1234'),
    });
    const command = createFileCommand(file, { uppercase: true });
    return {
        file,
        filesRepository,
        applicationsRepository,
        uploadSessionsRepository,
        now,
        events,
        handler,
        command,
    };
}

export function createUpdateFileWorkspaceFixture() {
    const currentWorkspace = createWorkspace();
    const file = createFile({
        applicationId: currentWorkspace.applicationId.value,
        workspaceId: currentWorkspace.id.value,
        workspace: currentWorkspace,
    });
    const newWorkspace = createWorkspace({
        id: '8b376e46-c2fc-4f75-a224-5e11f8cf0102',
        applicationId: file.applicationId.value,
    });
    const dependencies = createFileMutationDependencies(file, 'findByIdForApplication');
    const {
        filesRepository,
        applicationsRepository,
        uploadSessionsRepository,
        now,
        utcDateService,
    } = dependencies;
    const workspacesRepository = createMockWorkspacesRepository();
    workspacesRepository.findById.mockResolvedValue(newWorkspace);

    const events: string[] = [];
    const handler = new UpdateFileWorkspaceHandler({
        dbTransaction: createMockDbTransaction(
            {
                applicationsRepository,
                filesRepository,
                uploadSessionsRepository,
                workspacesRepository,
                utcDateService,
            },
            events
        ),
    });
    const command = {
        applicationId: file.applicationId.value,
        fileId: file.id.value,
        currentWorkspaceId: currentWorkspace.id.value,
        newWorkspaceId: newWorkspace.id.value,
    };
    return {
        file,
        currentWorkspace,
        newWorkspace,
        filesRepository,
        applicationsRepository,
        uploadSessionsRepository,
        events,
        workspacesRepository,
        now,
        handler,
        command,
    };
}
