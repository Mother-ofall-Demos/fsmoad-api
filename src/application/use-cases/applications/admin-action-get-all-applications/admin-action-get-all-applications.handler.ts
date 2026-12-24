import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { mapPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { APPLICATION_STATUS } from '../../../../domain/types/application/status.type.ts';
import { Status } from '../../../../domain/value-objects/application/status.vo.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import type { AdminActionGetAllApplicationsCommand } from './admin-action-get-all-applications.command.ts';
import type { AdminActionGetAllApplicationsResult } from './admin-action-get-all-applications.result.ts';
import type { AdminActionGetAllApplicationsUseCase } from './admin-action-get-all-applications.usecase.ts';

export class AdminActionGetAllApplicationsHandler implements AdminActionGetAllApplicationsUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;

    constructor({
        applicationsRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
    }

    async execute(
        command: AdminActionGetAllApplicationsCommand
    ): Promise<AdminActionGetAllApplicationsResult> {
        // Determine the filters to apply based on the command's filters
        // If no status filter is provided, default to ACTIVE status
        const filters: { status?: Status } = {};
        if (!command.filters.status) {
            filters.status = Status.from(APPLICATION_STATUS.ACTIVE);
        } else if (command.filters.status && command.filters.status !== '*') {
            filters.status = Status.from(command.filters.status);
        }

        const applicationsDomain = await this.applicationsRepository.getAll(
            command.pagination,
            filters
        );

        return mapPaginatedResult(applicationsDomain, toApplicationDTO);
    }
}
