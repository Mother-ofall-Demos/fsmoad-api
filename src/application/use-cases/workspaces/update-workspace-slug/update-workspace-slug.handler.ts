import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { WorkspaceSlugAlreadyExistsError } from '../../../../domain/errors/workspace.errors.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { fitPathParameter } from '../../../../domain/shared/fit-path-parameter.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Id as WorkspaceId } from '../../../../domain/value-objects/workspace/id.vo.ts';
import { Slug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    WORKSPACE_NOT_FOUND,
} from '../../../responses/workspaces.responses.ts';
import { WORKSPACE_SLUG_ALREADY_EXISTS } from '../create-workspace/create-workspace.result.ts';
import type { UpdateWorkspaceSlugCommand } from './update-workspace-slug.command.ts';
import type { UpdateWorkspaceSlugResult } from './update-workspace-slug.result.ts';
import type { UpdateWorkspaceSlugUseCase } from './update-workspace-slug.usecase.ts';

const MAX_SUFFIX_ATTEMPTS = 100;
const SUFFIX_DIGITS_COUNT = 4;

export class UpdateWorkspaceSlugHandler implements UpdateWorkspaceSlugUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;
    private readonly digitsGenerator: DigitsGeneratorPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        applicationsRepository,
        workspacesRepository,
        digitsGenerator,
        utcDateService,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        workspacesRepository: WorkspacesRepositoryPort;
        digitsGenerator: DigitsGeneratorPort;
        utcDateService: UtcDatePort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.workspacesRepository = workspacesRepository;
        this.digitsGenerator = digitsGenerator;
        this.utcDateService = utcDateService;
    }

    async execute(command: UpdateWorkspaceSlugCommand): Promise<UpdateWorkspaceSlugResult> {
        const applicationId = ApplicationId.from(command.applicationId);

        const application = await this.applicationsRepository.findById(applicationId);
        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        const workspaceId = WorkspaceId.from(command.workspaceId);

        const workspace = await this.workspacesRepository.findById(applicationId, workspaceId);
        if (!workspace) {
            return failure(WORKSPACE_NOT_FOUND);
        }

        const baseSlug = Slug.forWrite(command.slug);
        let slug = baseSlug;
        let attempts = 0;

        for (;;) {
            workspace.updateSlug({ slug }, { utcDateService: this.utcDateService });

            try {
                const updated = await this.workspacesRepository.update(applicationId, workspace);
                return success(toWorkspaceDTO(updated));
            } catch (error) {
                if (error instanceof EntityNotFoundError) {
                    return failure(WORKSPACE_NOT_FOUND);
                }
                if (!(error instanceof WorkspaceSlugAlreadyExistsError)) {
                    throw error;
                }
                if (!command.autoConfigure || attempts >= MAX_SUFFIX_ATTEMPTS) {
                    return failure(WORKSPACE_SLUG_ALREADY_EXISTS);
                }

                attempts += 1;
                slug = Slug.forWrite(
                    fitPathParameter(
                        baseSlug.value,
                        `-${this.digitsGenerator.generate(SUFFIX_DIGITS_COUNT)}`
                    )
                );
            }
        }
    }
}
