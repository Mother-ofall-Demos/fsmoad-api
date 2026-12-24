import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Slug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import type { GetWorkspaceSlugExistsCommand } from './get-workspace-slug-exists.command.ts';
import type { GetWorkspaceSlugExistsResult } from './get-workspace-slug-exists.result.ts';
import type { GetWorkspaceSlugExistsUseCase } from './get-workspace-slug-exists.usecase.ts';

export class GetWorkspaceSlugExistsHandler implements GetWorkspaceSlugExistsUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;

    constructor({
        applicationsRepository,
        workspacesRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        workspacesRepository: WorkspacesRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.workspacesRepository = workspacesRepository;
    }

    async execute(command: GetWorkspaceSlugExistsCommand): Promise<GetWorkspaceSlugExistsResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const slug = Slug.from(command.slug);

        if (!(await this.applicationsRepository.findById(applicationId))) {
            return failure(APPLICATION_NOT_FOUND);
        }
        const exists = await this.workspacesRepository.existsBySlug(applicationId, slug);

        return success({ exists });
    }
}
