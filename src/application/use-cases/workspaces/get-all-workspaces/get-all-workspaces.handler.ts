import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import type { GetAllWorkspacesCommand } from './get-all-workspaces.command.ts';
import type { GetAllWorkspacesResult } from './get-all-workspaces.result.ts';
import type { GetAllWorkspacesUseCase } from './get-all-workspaces.usecase.ts';

export class GetAllWorkspacesHandler implements GetAllWorkspacesUseCase {
    private readonly workspacesRepository: WorkspacesRepositoryPort;

    constructor({ workspacesRepository }: { workspacesRepository: WorkspacesRepositoryPort }) {
        this.workspacesRepository = workspacesRepository;
    }

    async execute(command: GetAllWorkspacesCommand): Promise<GetAllWorkspacesResult> {
        const workspaces = await this.workspacesRepository.listAll(Id.from(command.applicationId));

        return workspaces.map((workspace) => toWorkspaceDTO(workspace));
    }
}
