import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toQuotaStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { GetApplicationQuotaStorageByIdCommand } from './get-application-quota-storage-by-id.command.ts';
import type { GetApplicationQuotaStorageByIdResult } from './get-application-quota-storage-by-id.result.ts';
import type { GetApplicationQuotaStorageByIdUseCase } from './get-application-quota-storage-by-id.usecase.ts';

export class GetApplicationQuotaStorageByIdHandler implements GetApplicationQuotaStorageByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    public async execute(
        command: GetApplicationQuotaStorageByIdCommand
    ): Promise<GetApplicationQuotaStorageByIdResult> {
        const applicationId = Id.from(command.applicationId);
        const application = await this.applicationsRepository.findById(applicationId);

        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        return success(toQuotaStorageDTO(application.quotaBytes.value));
    }
}
