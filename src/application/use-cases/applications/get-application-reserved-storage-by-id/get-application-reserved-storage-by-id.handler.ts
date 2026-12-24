import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toReservedStorageDTO } from '../../../dtos/storage/storage.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { GetApplicationReservedStorageByIdCommand } from './get-application-reserved-storage-by-id.command.ts';
import type { GetApplicationReservedStorageByIdResult } from './get-application-reserved-storage-by-id.result.ts';
import type { GetApplicationReservedStorageByIdUseCase } from './get-application-reserved-storage-by-id.usecase.ts';

export class GetApplicationReservedStorageByIdHandler implements GetApplicationReservedStorageByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    public async execute(
        command: GetApplicationReservedStorageByIdCommand
    ): Promise<GetApplicationReservedStorageByIdResult> {
        const applicationId = Id.from(command.applicationId);
        const application = await this.applicationsRepository.findById(applicationId);

        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        return success(toReservedStorageDTO(application.reservedBytes.value));
    }
}
