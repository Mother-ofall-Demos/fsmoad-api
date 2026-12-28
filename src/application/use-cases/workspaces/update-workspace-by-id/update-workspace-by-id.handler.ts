import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import {
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from '../../../../domain/errors/workspace.errors.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Description } from '../../../../domain/value-objects/workspace/description.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { Name } from '../../../../domain/value-objects/workspace/name.vo.ts';
import { Slug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { Title } from '../../../../domain/value-objects/workspace/title.vo.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import {
    WORKSPACE_NAME_ALREADY_EXISTS,
    WORKSPACE_SLUG_ALREADY_EXISTS,
} from '../create-workspace/create-workspace.result.ts';
import type { UpdateWorkspaceByIdCommand } from './update-workspace-by-id.command.ts';
import type { UpdateWorkspaceByIdResult } from './update-workspace-by-id.result.ts';
import type { UpdateWorkspaceByIdUseCase } from './update-workspace-by-id.usecase.ts';

export class UpdateWorkspaceByIdHandler implements UpdateWorkspaceByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        applicationsRepository,
        workspacesRepository,
        utcDateService,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        workspacesRepository: WorkspacesRepositoryPort;
        utcDateService: UtcDatePort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.workspacesRepository = workspacesRepository;
        this.utcDateService = utcDateService;
    }

    async execute(command: UpdateWorkspaceByIdCommand): Promise<UpdateWorkspaceByIdResult> {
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

        workspace.updateDetails(
            {
                title: Title.from(command.title),
                description: Description.from(command.description),
                name: Name.from(command.name),
                slug: Slug.forWrite(command.slug),
            },
            { utcDateService: this.utcDateService }
        );
        try {
            return success(
                toWorkspaceDTO(await this.workspacesRepository.update(applicationId, workspace))
            );
        } catch (error) {
            if (error instanceof EntityNotFoundError) {
                return failure(WORKSPACE_NOT_FOUND);
            }
            if (error instanceof WorkspaceNameAlreadyExistsError) {
                return failure(WORKSPACE_NAME_ALREADY_EXISTS);
            }
            if (error instanceof WorkspaceSlugAlreadyExistsError) {
                return failure(WORKSPACE_SLUG_ALREADY_EXISTS);
            }

            throw error;
        }
    }
}
