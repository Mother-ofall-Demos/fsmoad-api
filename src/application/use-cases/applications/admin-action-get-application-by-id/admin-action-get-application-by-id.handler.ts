import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { AdminActionGetApplicationByIdCommand } from './admin-action-get-application-by-id.command.ts';
import type { AdminActionGetApplicationByIdResult } from './admin-action-get-application-by-id.result.ts';
import type { AdminActionGetApplicationByIdUseCase } from './admin-action-get-application-by-id.usecase.ts';

export class AdminActionGetApplicationByIdHandler implements AdminActionGetApplicationByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    async execute(
        command: AdminActionGetApplicationByIdCommand
    ): Promise<AdminActionGetApplicationByIdResult> {
        const applicationId = Id.from(command.applicationId);

        const application = await this.applicationsRepository.findById(applicationId);

        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        return success(toApplicationDTO(application));
    }
}
