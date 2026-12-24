import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toUsedStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { GetApplicationUsedStorageByIdCommand } from './get-application-used-storage-by-id.command.ts';
import type { GetApplicationUsedStorageByIdResult } from './get-application-used-storage-by-id.result.ts';
import type { GetApplicationUsedStorageByIdUseCase } from './get-application-used-storage-by-id.usecase.ts';

export class GetApplicationUsedStorageByIdHandler implements GetApplicationUsedStorageByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    public async execute(
        command: GetApplicationUsedStorageByIdCommand
    ): Promise<GetApplicationUsedStorageByIdResult> {
        const applicationId = Id.from(command.applicationId);
        const application = await this.applicationsRepository.findById(applicationId);

        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        return success(toUsedStorageDTO(application.usedBytes.value));
    }
}
