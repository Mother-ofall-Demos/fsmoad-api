import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { FileNameAlreadyExistsError } from '../../../../domain/errors/file.errors.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type {
    FileScope,
    FilesRepositoryPort,
} from '../../../../domain/ports/files-repository.port.ts';
import type { StorageGeneratorPort } from '../../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../../domain/ports/storage/handler.port.ts';
import type { StorageLockPort } from '../../../../domain/ports/storage-lock.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_STATUS } from '../../../../domain/types/file/status.type.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { UsedBytes } from '../../../../domain/value-objects/application/used-bytes.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { FILE_NAME_ALREADY_EXISTS } from '../../../responses/files.responses.ts';
import { WORKSPACE_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import {
    assertFileNameAvailable,
    type FileNameRepositories,
} from '../../../shared/assert-file-name-available.ts';
import { saveFileWithNameRetry } from '../../../shared/save-file-with-name-retry.ts';
import type { DeleteWorkspaceByIdCommand } from './delete-workspace-by-id.command.ts';
import {
    type DeleteWorkspaceByIdResult,
    INVALID_WORKSPACE_MOVE_DESTINATION,
} from './delete-workspace-by-id.result.ts';
import type { DeleteWorkspaceByIdUseCase } from './delete-workspace-by-id.usecase.ts';

interface DeleteWorkspaceTransactionDependencies extends FileNameRepositories {
    applicationsRepository: ApplicationsRepositoryPort;
    filesRepository: FilesRepositoryPort;
    storageLock: StorageLockPort;
    utcDateService: UtcDatePort;
    workspacesRepository: WorkspacesRepositoryPort;
}

export class DeleteWorkspaceByIdHandler implements DeleteWorkspaceByIdUseCase {
    private readonly dbTransaction: DbTransactionPort<DeleteWorkspaceTransactionDependencies>;
    private readonly digitsGenerator: DigitsGeneratorPort;
    private readonly storageGeneratorService: StorageGeneratorPort;
    private readonly storageHandlerService: StorageEnginePort;

    constructor({
        dbTransaction,
        digitsGenerator,
        storageGeneratorService,
        storageHandlerService,
    }: {
        dbTransaction: DbTransactionPort<DeleteWorkspaceTransactionDependencies>;
        digitsGenerator: DigitsGeneratorPort;
        storageGeneratorService: StorageGeneratorPort;
        storageHandlerService: StorageEnginePort;
    }) {
        this.dbTransaction = dbTransaction;
        this.digitsGenerator = digitsGenerator;
        this.storageGeneratorService = storageGeneratorService;
        this.storageHandlerService = storageHandlerService;
    }

    async execute(command: DeleteWorkspaceByIdCommand): Promise<DeleteWorkspaceByIdResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const workspaceId = WorkspaceId.from(command.workspaceId);
        const scope = { applicationId, workspaceId };
        const destination =
            command.force || command.moveFilesTo === null
                ? null
                : WorkspaceId.from(command.moveFilesTo);

        // in case of force delete, destination can be null
        // if not force delete, destination must be specified and different from the source workspace
        if (!command.force && (!destination || destination.equals(workspaceId))) {
            return failure(INVALID_WORKSPACE_MOVE_DESTINATION);
        }

        return this.dbTransaction.execute(async (dependencies) => {
            const { workspacesRepository } = dependencies;
            const result = await (destination
                ? this.moveFiles(
                      scope,
                      destination,
                      command.autoConfigureConflictedFilenames,
                      dependencies
                  )
                : this.hardDeleteFiles(scope, dependencies));
            if (!result.ok) {
                return result;
            }

            try {
                await workspacesRepository.delete(applicationId, workspaceId);
                return success(null);
            } catch (error) {
                if (error instanceof EntityNotFoundError && error.entity === 'Workspace') {
                    return failure(WORKSPACE_NOT_FOUND);
                }
                throw error;
            }
        });
    }

    private async moveFiles(
        scope: FileScope,
        destination: WorkspaceId,
        autoConfigureConflictedFilenames: boolean,
        dependencies: DeleteWorkspaceTransactionDependencies
    ): Promise<DeleteWorkspaceByIdResult> {
        const { applicationId, workspaceId } = scope;
        const { applicationsRepository, filesRepository, workspacesRepository, utcDateService } =
            dependencies;
        if (!(await applicationsRepository.findByIdForUpdate(applicationId))) {
            return failure(WORKSPACE_NOT_FOUND);
        }
        const source = await workspacesRepository.findByIdForUpdate(applicationId, workspaceId);
        const destinationWorkspace = await workspacesRepository.findById(
            applicationId,
            destination
        );
        if (!source || !destinationWorkspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        try {
            const files = await filesRepository.listAllForUpdate(scope);
            for (const file of files) {
                const originalName = file.name;
                const result = await saveFileWithNameRetry(
                    file,
                    autoConfigureConflictedFilenames,
                    { digitsGenerator: this.digitsGenerator, utcDateService },
                    async (candidate) => {
                        await assertFileNameAvailable(
                            {
                                applicationId,
                                workspaceId: destination,
                                name: candidate.name,
                                namespace: candidate.namespace,
                            },
                            dependencies,
                            candidate.id
                        );
                        // Persist renamed candidates so the source's unique constraint also
                        // prevents collisions with other files in the batch.
                        return candidate.name.equals(originalName)
                            ? candidate
                            : filesRepository.updateDetails(scope, candidate);
                    }
                );
                if (!result.ok) {
                    return result;
                }
            }
            await filesRepository.updateWorkspaceBatch(scope, destination);
            return success(null);
        } catch (error) {
            if (error instanceof FileNameAlreadyExistsError) {
                return failure(FILE_NAME_ALREADY_EXISTS);
            }
            throw error;
        }
    }

    private async hardDeleteFiles(
        scope: FileScope,
        {
            applicationsRepository,
            filesRepository,
            storageLock,
            workspacesRepository,
        }: DeleteWorkspaceTransactionDependencies
    ): Promise<DeleteWorkspaceByIdResult> {
        const { applicationId, workspaceId } = scope;
        // Match upload's lock order before blocking new references to the workspace.
        await storageLock.acquire();

        const application = await applicationsRepository.findByIdForUpdate(applicationId);
        const workspace = await workspacesRepository.findByIdForUpdate(applicationId, workspaceId);
        if (!application || !workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        const files = await filesRepository.listAllForUpdate(scope);
        let releasedBytes = 0n;
        const removeObjectsPromises = [];
        for (const file of files) {
            if (
                file.isAvailable() ||
                (file.status.value === FILE_STATUS.DELETED && !file.isPurged())
            ) {
                releasedBytes += file.sizeBytes.value;
            }
            const objectName = this.storageGeneratorService.generateFinalSystemObjectId(
                file.objectId.value,
                file.id.value
            );
            removeObjectsPromises.push(this.storageHandlerService.remove(objectName, 'objects'));
        }

        // remove all objects from storage and hard delete the files in the workspace concurrently
        // persist a deletion state before irreversibly removing objects from storage
        await Promise.all(removeObjectsPromises);

        // remove objects from storage
        await filesRepository.hardDeleteBatch(scope);

        // Seeded files can predate usage accounting, so a decrement must never go below zero.
        const remainingBytes = application.usedBytes.value - releasedBytes;
        await applicationsRepository.updateUsedBytes(
            applicationId,
            UsedBytes.from(remainingBytes > 0n ? remainingBytes : 0n)
        );

        return success(null);
    }
}
