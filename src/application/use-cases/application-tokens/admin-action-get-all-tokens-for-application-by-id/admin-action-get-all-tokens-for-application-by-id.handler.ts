import type { ApplicationTokensRepositoryPort } from '../../../../domain/ports/application-tokens-repository.port.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import { ApplicationTokenDTOSchema } from '../../../../domain/schemas/application/application-token.schema.ts';
import { PaginationSchema } from '../../../../domain/schemas/pagination.schema.ts';
import { validateOrder } from '../../../../domain/shared/order.ts';
import { mapPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';
import type { AdminActionGetAllTokensForApplicationByIdCommand } from './admin-action-get-all-tokens-for-application-by-id.command.ts';
import type { AdminActionGetAllTokensForApplicationByIdResult } from './admin-action-get-all-tokens-for-application-by-id.result.ts';
import type { AdminActionGetAllTokensForApplicationByIdUseCase } from './admin-action-get-all-tokens-for-application-by-id.usecase.ts';

export class AdminActionGetAllTokensForApplicationByIdHandler implements AdminActionGetAllTokensForApplicationByIdUseCase {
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
        command: AdminActionGetAllTokensForApplicationByIdCommand
    ): Promise<AdminActionGetAllTokensForApplicationByIdResult> {
        const applicationId = Id.from(command.applicationId);
        // Validate and snapshot pagination before asynchronous work, including internal callers.
        const pagination = PaginationSchema.parse(command.pagination);
        if (pagination.order) {
            validateOrder(
                pagination.order,
                ApplicationTokenDTOSchema.omit({ application: true }).keyof().options
            );
        }

        const application = await this.applicationsRepository.findById(applicationId);
        if (!application || application.isDeleted()) {
            return failure(APPLICATION_NOT_FOUND);
        }

        if (application.isSuspended()) {
            return failure(APPLICATION_SUSPENDED);
        }

        const tokens = await this.applicationTokensRepository.getAll(applicationId, pagination);

        return success(mapPaginatedResult(tokens, toApplicationTokenDTO));
    }
}
