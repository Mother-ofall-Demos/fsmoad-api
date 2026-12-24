import { ApplicationToken } from '../../../../domain/entities/application/application-token.entity.ts';
import { EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import type { ApplicationTokenPort } from '../../../../domain/ports/application-token.port.ts';
import type { ApplicationTokensRepositoryPort } from '../../../../domain/ports/application-tokens-repository.port.ts';
import type { ApplicationsRepositoryPort } from '../../../../domain/ports/applications-repository.port.ts';
import type { DbTransactionPort } from '../../../../domain/ports/db-transaction.port.ts';
import type { IdGeneratorPort } from '../../../../domain/ports/id-generator.port.ts';
import type { UtcDatePort } from '../../../../domain/ports/utc-date.port.ts';
import { ApplicationTokenCreateSchema } from '../../../../domain/schemas/application/application-token.schema.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { KeyHash } from '../../../../domain/value-objects/application/key-hash.vo.ts';
import { KeyPrefix } from '../../../../domain/value-objects/application/key-prefix.vo.ts';
import { Name } from '../../../../domain/value-objects/application/name.vo.ts';
import { toApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';
import type { AdminActionCreateTokenForApplicationByIdCommand } from './admin-action-create-token-for-application-by-id.command.ts';
import { type AdminActionCreateTokenForApplicationByIdResult } from './admin-action-create-token-for-application-by-id.result.ts';
import type { AdminActionCreateTokenForApplicationByIdUseCase } from './admin-action-create-token-for-application-by-id.usecase.ts';

interface CreateApplicationTokenDependencies {
    applicationTokenService: ApplicationTokenPort;
    applicationsRepository: ApplicationsRepositoryPort;
    applicationTokensRepository: ApplicationTokensRepositoryPort;
    utcDateService: UtcDatePort;
    idGenerator: IdGeneratorPort;
}

type CreateApplicationTokenDbTransaction = DbTransactionPort<CreateApplicationTokenDependencies>;

export class AdminActionCreateTokenForApplicationByIdHandler implements AdminActionCreateTokenForApplicationByIdUseCase {
    private readonly dbTransaction: CreateApplicationTokenDbTransaction;

    constructor({ dbTransaction }: { dbTransaction: CreateApplicationTokenDbTransaction }) {
        this.dbTransaction = dbTransaction;
    }

    async execute(
        command: AdminActionCreateTokenForApplicationByIdCommand
    ): Promise<AdminActionCreateTokenForApplicationByIdResult> {
        const applicationId = Id.from(command.applicationId);
        // Validate and snapshot caller-owned dates before any asynchronous work or key generation.
        const token = ApplicationTokenCreateSchema.parse(command.token);

        return this.dbTransaction.execute(
            async ({
                applicationTokenService,
                applicationsRepository,
                applicationTokensRepository,
                utcDateService,
                idGenerator,
            }): Promise<AdminActionCreateTokenForApplicationByIdResult> => {
                // Hold the parent row lock through INSERT and commit, serializing status changes.
                const application = await applicationsRepository.findByIdForUpdate(applicationId);
                if (!application || application.isDeleted()) {
                    return failure(APPLICATION_NOT_FOUND);
                }

                if (application.isSuspended()) {
                    return failure(APPLICATION_SUSPENDED);
                }

                const generatedTokenData = applicationTokenService.generate();
                const applicationToken = ApplicationToken.create(
                    {
                        applicationId,
                        name: Name.from(token.name),
                        keyPrefix: KeyPrefix.from(generatedTokenData.keyPrefix),
                        keyHash: KeyHash.from(generatedTokenData.keyHash),
                        expiresAt: token.expiresAt ?? null,
                    },
                    { idGenerator, utcDateService }
                );

                try {
                    const persistedToken = await applicationTokensRepository.insert(
                        applicationId,
                        applicationToken
                    );

                    // The transaction runner exposes this result only after a successful commit.
                    return success({
                        details: toApplicationTokenDTO(persistedToken),
                        token: generatedTokenData.token,
                    });
                } catch (error) {
                    if (error instanceof EntityNotFoundError) {
                        return failure(APPLICATION_NOT_FOUND);
                    }

                    throw error;
                }
            }
        );
    }
}
