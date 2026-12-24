import type { ApplicationTokensRepositoryPort } from '../../../../domain/ports/application-tokens-repository.port.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';
import type { AdminActionGetTokenByIdForApplicationByIdCommand } from './admin-action-get-token-by-id-for-application-by-id.command.ts';
import type { AdminActionGetTokenByIdForApplicationByIdResult } from './admin-action-get-token-by-id-for-application-by-id.result.ts';
import type { AdminActionGetTokenByIdForApplicationByIdUseCase } from './admin-action-get-token-by-id-for-application-by-id.usecase.ts';

export class AdminActionGetTokenByIdForApplicationByIdHandler implements AdminActionGetTokenByIdForApplicationByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly applicationTokensRepository: ApplicationTokensRepositoryPort;

    constructor({
        applicationsRepository,
        applicationTokensRepository,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        applicationTokensRepository: ApplicationTokensRepositoryPort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.applicationTokensRepository = applicationTokensRepository;
    }

    async execute(
        command: AdminActionGetTokenByIdForApplicationByIdCommand
    ): Promise<AdminActionGetTokenByIdForApplicationByIdResult> {
        const applicationId = Id.from(command.applicationId);
        const tokenId = Id.from(command.tokenId);

        const application = await this.applicationsRepository.findById(applicationId);
        if (!application || application.isDeleted()) {
            return failure(APPLICATION_NOT_FOUND);
        }

        if (application.isSuspended()) {
            return failure(APPLICATION_SUSPENDED);
        }

        const token = await this.applicationTokensRepository.findById(applicationId, tokenId);
        if (!token) {
            return failure(APPLICATION_TOKEN_NOT_FOUND);
        }

        return success(toApplicationTokenDTO(token));
    }
}
