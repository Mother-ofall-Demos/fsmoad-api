import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NAME_ALREADY_EXISTS, FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import {
    assertFileNameAvailable,
    type FileNameRepositories,
} from '../../../shared/assert-file-name-available.ts';
import type { UpdateFileWorkspaceCommand } from './update-file-workspace.command.ts';
import {
    NOTHING_TO_UPDATE,
    type UpdateFileWorkspaceResult,
} from './update-file-workspace.result.ts';
import type { UpdateFileWorkspaceUseCase } from './update-file-workspace.usecase.ts';

type UpdateFileWorkspaceTransaction = FileNameRepositories & {
    applicationsRepository: ApplicationsRepositoryPort;
    workspacesRepository: WorkspacesRepositoryPort;
    utcDateService: UtcDatePort;
};

export class UpdateFileWorkspaceHandler implements UpdateFileWorkspaceUseCase {
    private readonly dbTransaction: DbTransactionPort<UpdateFileWorkspaceTransaction>;

    constructor({
        dbTransaction,
    }: {
        dbTransaction: DbTransactionPort<UpdateFileWorkspaceTransaction>;
    }) {
        this.dbTransaction = dbTransaction;
    }

    async execute(command: UpdateFileWorkspaceCommand): Promise<UpdateFileWorkspaceResult> {
        // check that the provided workspaces are different
        if (command.currentWorkspaceId === command.newWorkspaceId) {
            return success(NOTHING_TO_UPDATE);
        }

        const fileId = FileId.from(command.fileId);
        const applicationId = ApplicationId.from(command.applicationId);
        const newWorkspaceId = WorkspaceId.from(command.newWorkspaceId);
        const currentWorkspaceId = WorkspaceId.from(command.currentWorkspaceId);

        return this.dbTransaction.execute(
            async (dependencies): Promise<UpdateFileWorkspaceResult> => {
                const {
                    applicationsRepository,
                    filesRepository,
                    workspacesRepository,
                    utcDateService,
                } = dependencies;
                if (!(await applicationsRepository.findByIdForUpdate(applicationId))) {
                    return failure(FILE_NOT_FOUND);
                }

                const [file, newWorkspace] = await Promise.all([
                    filesRepository.findByIdForApplication(applicationId, fileId),
                    workspacesRepository.findById(applicationId, newWorkspaceId),
                ]);

                // check that the file exists
                if (!file) {
                    return failure(FILE_NOT_FOUND);
                }

                // check that the new workspace exists
                if (!newWorkspace) {
                    return failure(WORKSPACE_NOT_FOUND);
                }

                // check that the current workspace matches the file's workspace
                if (!file.workspaceId.equals(currentWorkspaceId)) {
                    return failure(WORKSPACE_NOT_FOUND);
                }

                // check if the file is already in the new workspace
                if (file.workspaceId.equals(newWorkspaceId)) {
                    return success(NOTHING_TO_UPDATE);
                }

                // change the file's workspace
                file.changeWorkspace(newWorkspaceId, { utcDateService });

                try {
                    await assertFileNameAvailable(file, dependencies, file.id);
                    const updatedFile = await filesRepository.updateWorkspace(
                        { applicationId, workspaceId: currentWorkspaceId },
                        file
                    );

                    return success(toFileDTO(updatedFile));
                } catch (error) {
                    if (error instanceof FileNameAlreadyExistsError) {
                        return failure(FILE_NAME_ALREADY_EXISTS);
                    }
                    if (error instanceof EntityNotFoundError && error.entity === 'Workspace') {
                        return failure(WORKSPACE_NOT_FOUND);
                    } else if (error instanceof EntityNotFoundError && error.entity === 'File') {
                        return failure(FILE_NOT_FOUND);
                    }
                    throw error;
                }
            }
        );
    }
}
