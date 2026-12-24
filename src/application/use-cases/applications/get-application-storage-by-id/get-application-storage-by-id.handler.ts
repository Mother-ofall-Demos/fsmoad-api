import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { GetApplicationStorageByIdCommand } from './get-application-storage-by-id.command.ts';
import type { GetApplicationStorageByIdResult } from './get-application-storage-by-id.result.ts';
import type { GetApplicationStorageByIdUseCase } from './get-application-storage-by-id.usecase.ts';

export class GetApplicationStorageByIdHandler implements GetApplicationStorageByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    public async execute(
        command: GetApplicationStorageByIdCommand
    ): Promise<GetApplicationStorageByIdResult> {
        const applicationId = Id.from(command.applicationId);
        const application = await this.applicationsRepository.findById(applicationId);

        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        return success(
            toStorageDTO({
                totalQuotaBytes: application.quotaBytes.value,
                usedBytes: application.usedBytes.value,
                reservedBytes: application.reservedBytes.value,
            })
        );
    }
}
