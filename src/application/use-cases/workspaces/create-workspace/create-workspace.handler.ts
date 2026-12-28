import { ZodError } from 'zod';

import { Workspace } from '../../../../domain/entities/workspace/workspace.entity.ts';
import {
    WorkspaceNameAlreadyExistsError,
    WorkspaceSlugAlreadyExistsError,
} from '../../../../domain/errors/workspace.errors.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DigitsGeneratorPort } from '../../../../domain/ports/digits-generator.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { NameGeneratorPort } from '../../../../domain/ports/name-generator.port.ts';
import type { SlugGeneratorPort } from '../../../../domain/ports/slug-generator.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import type { WorkspacesRepositoryPort } from '../../../../domain/ports/workspaces-repository.port.ts';
import { fitPathParameter } from '../../../../domain/shared/fit-path-parameter.ts';
import { failure, type Result, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { Description } from '../../../../domain/value-objects/workspace/description.vo.ts';
import { Name } from '../../../../domain/value-objects/workspace/name.vo.ts';
import { Slug } from '../../../../domain/value-objects/workspace/slug.vo.ts';
import { Title } from '../../../../domain/value-objects/workspace/title.vo.ts';
import { toWorkspaceDTO } from '../../../dtos/workspace/workspace.dto.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/workspaces.responses.ts';
import type {
    CreateWorkspaceCommand,
    CreateWorkspaceCommandSettings,
} from './create-workspace.command.ts';
import {
    type CreateWorkspaceResult,
    WORKSPACE_GENERATED_VALUE_INVALID,
    WORKSPACE_NAME_ALREADY_EXISTS,
    WORKSPACE_SLUG_ALREADY_EXISTS,
} from './create-workspace.result.ts';
import type { CreateWorkspaceUseCase } from './create-workspace.usecase.ts';

const MAX_SUFFIX_ATTEMPTS = 100;
const SUFFIX_DIGITS_COUNT = 4;

function canRetryWithSuffix(autoGenerate: boolean, attempts: number): boolean {
    return autoGenerate && attempts < MAX_SUFFIX_ATTEMPTS;
}

interface SuffixRetryState {
    baseName: Name;
    baseSlug: Slug;
    nameAttempts: number;
    slugAttempts: number;
}

export class CreateWorkspaceHandler implements CreateWorkspaceUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly workspacesRepository: WorkspacesRepositoryPort;
    private readonly nameGenerator: NameGeneratorPort;
    private readonly slugGenerator: SlugGeneratorPort;
    private readonly digitsGenerator: DigitsGeneratorPort;
    private readonly idGenerator: IdGeneratorPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        applicationsRepository,
        workspacesRepository,
        nameGenerator,
        slugGenerator,
        digitsGenerator,
        idGenerator,
        utcDateService,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        workspacesRepository: WorkspacesRepositoryPort;
        nameGenerator: NameGeneratorPort;
        slugGenerator: SlugGeneratorPort;
        digitsGenerator: DigitsGeneratorPort;
        idGenerator: IdGeneratorPort;
        utcDateService: UtcDatePort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.workspacesRepository = workspacesRepository;
        this.nameGenerator = nameGenerator;
        this.slugGenerator = slugGenerator;
        this.digitsGenerator = digitsGenerator;
        this.idGenerator = idGenerator;
        this.utcDateService = utcDateService;
    }

    async execute(command: CreateWorkspaceCommand): Promise<CreateWorkspaceResult> {
        const { workspaceData } = command;
        const applicationId = ApplicationId.from(workspaceData.applicationId);

        const application = await this.applicationsRepository.findById(applicationId);
        if (!application) {
            return failure(APPLICATION_NOT_FOUND);
        }

        const title = Title.from(workspaceData.title);
        const description = Description.from(workspaceData.description);
        let baseName: Name;
        let baseSlug: Slug;
        try {
            baseName =
                workspaceData.name === null
                    ? Name.generate(title.value, this.nameGenerator)
                    : Name.from(workspaceData.name);
            baseSlug =
                workspaceData.slug === null
                    ? Slug.generate(title.value, this.slugGenerator)
                    : Slug.forWrite(workspaceData.slug);
        } catch (error) {
            if (error instanceof ZodError) return failure(WORKSPACE_GENERATED_VALUE_INVALID);
            throw error;
        }

        const workspace = Workspace.create(
            { applicationId, title, description, name: baseName, slug: baseSlug },
            { idGenerator: this.idGenerator, utcDateService: this.utcDateService }
        );

        return this.insertWithSuffixes(workspace, command.settings);
    }

    private async insertWithSuffixes(
        initialWorkspace: Workspace,
        settings: CreateWorkspaceCommandSettings
    ): Promise<CreateWorkspaceResult> {
        const { applicationId } = initialWorkspace;
        const state: SuffixRetryState = {
            baseName: initialWorkspace.name,
            baseSlug: initialWorkspace.slug,
            nameAttempts: 0,
            slugAttempts: 0,
        };
        let workspace = initialWorkspace;

        for (;;) {
            try {
                const persisted = await this.workspacesRepository.insert(applicationId, workspace);
                return success(toWorkspaceDTO(persisted));
            } catch (error) {
                const retry = this.nextCandidate(error, workspace, settings, state);

                if (!retry.ok) {
                    return retry;
                }

                workspace = retry.value;
            }
        }
    }

    private nextCandidate(
        error: unknown,
        workspace: Workspace,
        settings: CreateWorkspaceCommandSettings,
        state: SuffixRetryState
    ): Result<
        Workspace,
        typeof WORKSPACE_NAME_ALREADY_EXISTS | typeof WORKSPACE_SLUG_ALREADY_EXISTS
    > {
        let { name, slug } = workspace;

        if (error instanceof WorkspaceNameAlreadyExistsError) {
            if (!canRetryWithSuffix(settings.autoGenerateName, state.nameAttempts)) {
                return failure(WORKSPACE_NAME_ALREADY_EXISTS);
            }

            state.nameAttempts += 1;
            name = Name.from(
                `${state.baseName.value}-${this.digitsGenerator.generate(SUFFIX_DIGITS_COUNT)}`
            );
        } else if (error instanceof WorkspaceSlugAlreadyExistsError) {
            if (!canRetryWithSuffix(settings.autoGenerateSlug, state.slugAttempts)) {
                return failure(WORKSPACE_SLUG_ALREADY_EXISTS);
            }

            state.slugAttempts += 1;
            slug = Slug.forWrite(
                fitPathParameter(
                    state.baseSlug.value,
                    `-${this.digitsGenerator.generate(SUFFIX_DIGITS_COUNT)}`
                )
            );
        } else {
            throw error;
        }

        return success(
            Workspace.from({
                id: workspace.id,
                applicationId: workspace.applicationId,
                title: workspace.title,
                description: workspace.description,
                name,
                slug,
                createdAt: workspace.createdAt,
                updatedAt: workspace.updatedAt,
            })
        );
    }
}
