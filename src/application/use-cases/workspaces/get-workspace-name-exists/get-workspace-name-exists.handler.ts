import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Name } from '../../../../domain/value-objects/workspace/name.vo.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import type { GetWorkspaceNameExistsCommand } from './get-workspace-name-exists.command.ts';
import type { GetWorkspaceNameExistsResult } from './get-workspace-name-exists.result.ts';
import type { GetWorkspaceNameExistsUseCase } from './get-workspace-name-exists.usecase.ts';

export class GetWorkspaceNameExistsHandler implements GetWorkspaceNameExistsUseCase {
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

    async execute(command: GetWorkspaceNameExistsCommand): Promise<GetWorkspaceNameExistsResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const name = Name.from(command.name);

        if (!(await this.applicationsRepository.findById(applicationId))) {
            return failure(APPLICATION_NOT_FOUND);
        }

        const exists = await this.workspacesRepository.existsByName(applicationId, name);

        return success({ exists });
    }
}
