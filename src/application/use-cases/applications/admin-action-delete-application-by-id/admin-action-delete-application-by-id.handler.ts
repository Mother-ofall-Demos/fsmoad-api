import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';
import type { AdminActionDeleteApplicationByIdCommand } from './admin-action-delete-application-by-id.command.ts';
import type { AdminActionDeleteApplicationByIdResult } from './admin-action-delete-application-by-id.result.ts';
import type { AdminActionDeleteApplicationByIdUseCase } from './admin-action-delete-application-by-id.usecase.ts';

export class AdminActionDeleteApplicationByIdHandler implements AdminActionDeleteApplicationByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    async execute(
        command: AdminActionDeleteApplicationByIdCommand
    ): Promise<AdminActionDeleteApplicationByIdResult> {
        const applicationId = Id.from(command.applicationId);

        try {
            await this.applicationsRepository.delete(applicationId);
            return success(null);
        } catch (error) {
            if (error instanceof EntityNotFoundError) {
                return failure(APPLICATION_NOT_FOUND);
            }

            throw error;
        }
    }
}
