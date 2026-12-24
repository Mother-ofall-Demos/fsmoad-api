import type { ApplicationTokensRepositoryPort } from '../../../../domain/ports/application-tokens-repository.port.ts';
import { ApplicationTokenDTOSchema } from '../../../../domain/schemas/application/application-token.schema.ts';
import { PaginationSchema } from '../../../../domain/schemas/pagination.schema.ts';
import { validateOrder } from '../../../../domain/shared/order.ts';
import { mapPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { toApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import type { AdminActionGetAllTokensCommand } from './admin-action-get-all-tokens.command.ts';
import type { AdminActionGetAllTokensResult } from './admin-action-get-all-tokens.result.ts';
import type { AdminActionGetAllTokensUseCase } from './admin-action-get-all-tokens.usecase.ts';

export class AdminActionGetAllTokensHandler implements AdminActionGetAllTokensUseCase {
    private readonly applicationTokensRepository: ApplicationTokensRepositoryPort;

    constructor({
        applicationTokensRepository,
    }: {
        applicationTokensRepository: ApplicationTokensRepositoryPort;
    }) {
        this.applicationTokensRepository = applicationTokensRepository;
    }

    async execute(command: AdminActionGetAllTokensCommand): Promise<AdminActionGetAllTokensResult> {
        const pagination = PaginationSchema.parse(command.pagination);
        if (pagination.order) {
            validateOrder(
                pagination.order,
                ApplicationTokenDTOSchema.omit({ application: true }).keyof().options
            );
        }

        const tokens = await this.applicationTokensRepository.getAllForAdmin(pagination);

        return mapPaginatedResult(tokens, toApplicationTokenDTO);
    }
}
