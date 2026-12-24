import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import type { GetWorkspaceByIdCommand } from './get-workspace-by-id.command.ts';
import type { GetWorkspaceByIdResult } from './get-workspace-by-id.result.ts';
import type { GetWorkspaceByIdUseCase } from './get-workspace-by-id.usecase.ts';

export class GetWorkspaceByIdHandler implements GetWorkspaceByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;

    constructor({
        workspacesRepository,
        applicationsRepository,
    }: {
        workspacesRepository: WorkspacesRepositoryPort;
        applicationsRepository: ApplicationsRepositoryPort;
    }) {
        this.workspacesRepository = workspacesRepository;
        this.applicationsRepository = applicationsRepository;
    }

    async execute(command: GetWorkspaceByIdCommand): Promise<GetWorkspaceByIdResult> {
        const applicationId = ApplicationId.from(command.applicationId);
        const workspaceId = WorkspaceId.from(command.workspaceId);

        const application = await this.applicationsRepository.findById(applicationId);

        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        const workspace = await this.workspacesRepository.findById(applicationId, workspaceId);

        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        return success(toWorkspaceDTO(workspace));
    }
}
