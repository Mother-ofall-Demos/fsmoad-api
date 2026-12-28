import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type { FilesRepositoryPort } from '../../../../domain/ports/files-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as FileId } from '../../../../domain/value-objects/file/id.vo.ts';
import { Metadata } from '../../../../domain/value-objects/file/metadata.vo.ts';
import { Name } from '../../../../domain/value-objects/file/name.vo.ts';
import { Namespace } from '../../../../domain/value-objects/file/namespace.vo.ts';
import { toFileDTO } from '../../../dtos/file/file.dto.ts';
import { FILE_NOT_FOUND } from '../../../responses/files.responses.ts';
import {
    assertFileNameAvailable,
    type FileNameRepositories,
} from '../../../shared/assert-file-name-available.ts';
import { saveFileWithNameRetry } from '../../../shared/save-file-with-name-retry.ts';
import type { UpdateFileByIdCommand } from './update-file-by-id.command.ts';
import type { UpdateFileByIdResult } from './update-file-by-id.result.ts';
import type { UpdateFileByIdUseCase } from './update-file-by-id.usecase.ts';

type UpdateFileDbTransaction = DbTransactionPort<
    FileNameRepositories & {
        applicationsRepository: ApplicationsRepositoryPort;
        filesRepository: FilesRepositoryPort;
        utcDateService: UtcDatePort;
    }
>;

export class UpdateFileByIdHandler implements UpdateFileByIdUseCase {
    private readonly dbTransaction: UpdateFileDbTransaction;
    private readonly digitsGenerator: DigitsGeneratorPort;

    constructor({
        dbTransaction,
        digitsGenerator,
    }: {
        dbTransaction: UpdateFileDbTransaction;
        digitsGenerator: DigitsGeneratorPort;
    }) {
        this.dbTransaction = dbTransaction;
        this.digitsGenerator = digitsGenerator;
    }

    async execute(command: UpdateFileByIdCommand): Promise<UpdateFileByIdResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const fileId = FileId.from(command.fileId);
        const { name, namespace, metadata } = command;
        const details = {
            name: name === undefined ? undefined : Name.forWrite(name),
            namespace: namespace === undefined ? undefined : Namespace.forWrite(namespace),
            metadata: metadata === undefined ? undefined : Metadata.from(JSON.stringify(metadata)),
        };

        return this.dbTransaction.execute(async (dependencies) => {
            const { filesRepository, utcDateService, applicationsRepository } = dependencies;
            if (!(await applicationsRepository.findByIdForUpdate(applicationId))) {
                return failure(FILE_NOT_FOUND);
            }
            const file = await filesRepository.findByIdForUpdate(applicationId, fileId);
            if (!file) {
                return failure(FILE_NOT_FOUND);
            }

            file.updateDetails(details, { utcDateService });
            const scope = { applicationId, workspaceId: file.workspaceId };
            const updated = await saveFileWithNameRetry(
                file,
                command.autoConfigName ?? false,
                { digitsGenerator: this.digitsGenerator, utcDateService },
                async (candidate) => {
                    await assertFileNameAvailable(candidate, dependencies, file.id);
                    return filesRepository.updateDetails(scope, candidate);
                }
            );

            return updated.ok ? success(toFileDTO(updated.value)) : updated;
        });
    }
}
