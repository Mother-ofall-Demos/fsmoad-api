import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { ApplicationTokensRepositoryPort } from '../../../../domain/ports/application-tokens-repository.port.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';
import type { AdminActionRevokeTokenByIdForApplicationByIdCommand } from './admin-action-revoke-token-by-id-for-application-by-id.command.ts';
import type { AdminActionRevokeTokenByIdForApplicationByIdResult } from './admin-action-revoke-token-by-id-for-application-by-id.result.ts';
import type { AdminActionRevokeTokenByIdForApplicationByIdUseCase } from './admin-action-revoke-token-by-id-for-application-by-id.usecase.ts';

export class AdminActionRevokeTokenByIdForApplicationByIdHandler implements AdminActionRevokeTokenByIdForApplicationByIdUseCase {
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly applicationTokensRepository: ApplicationTokensRepositoryPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        applicationsRepository,
        applicationTokensRepository,
        utcDateService,
    }: {
        applicationsRepository: ApplicationsRepositoryPort;
        applicationTokensRepository: ApplicationTokensRepositoryPort;
        utcDateService: UtcDatePort;
    }) {
        this.applicationsRepository = applicationsRepository;
        this.applicationTokensRepository = applicationTokensRepository;
        this.utcDateService = utcDateService;
    }

    async execute(
        command: AdminActionRevokeTokenByIdForApplicationByIdCommand
    ): Promise<AdminActionRevokeTokenByIdForApplicationByIdResult> {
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

        // revoke token here
        token.revoke({ utcDateService: this.utcDateService });

        try {
            const updatedToken = await this.applicationTokensRepository.update(
                applicationId,
                token
            );
            return success(toApplicationTokenDTO(updatedToken));
        } catch (error) {
            if (error instanceof EntityNotFoundError) {
                return failure(APPLICATION_TOKEN_NOT_FOUND);
            }

            throw error;
        }
    }
}
