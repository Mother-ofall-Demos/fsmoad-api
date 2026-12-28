import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { Status } from '../../../../domain/value-objects/application/status.vo.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { AdminActionUpdateApplicationStatusByIdCommand } from './admin-action-update-application-status-by-id.command.ts';
import type { AdminActionUpdateApplicationStatusByIdResult } from './admin-action-update-application-status-by-id.result.ts';
import type { AdminActionUpdateApplicationStatusByIdUseCase } from './admin-action-update-application-status-by-id.usecase.ts';

export class AdminActionUpdateApplicationStatusByIdHandler implements AdminActionUpdateApplicationStatusByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        applicationsRepository,
        utcDateService,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        utcDateService: UtcDatePort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.utcDateService = utcDateService;
    }

    async execute(
        command: AdminActionUpdateApplicationStatusByIdCommand
    ): Promise<AdminActionUpdateApplicationStatusByIdResult> {
        const applicationId = Id.from(command.applicationId);

        const application = await this.applicationsRepository.findById(applicationId);
        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        application.updateStatus(
            {
                status: Status.from(command.newStatus),
            },
            {
                utcDateService: this.utcDateService,
            }
        );

        try {
            const updatedApplication = await this.applicationsRepository.updateStatus(application);
            return success(toApplicationDTO(updatedApplication));
        } catch (error) {
            if (error instanceof EntityNotFoundError) {
                return failure(APPLICATION_NOT_FOUND);
            }

            throw error;
        }
    }
}
