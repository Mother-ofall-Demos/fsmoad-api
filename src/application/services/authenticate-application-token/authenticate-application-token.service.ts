import {
    APPLICATION_TOKEN_KEY_CONSTANT_PREFIX_LENGTH,
    APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH,
    APPLICATION_TOKEN_KEY_SEPARATOR,
} from '../../../domain/constants/application-token.constants.ts';
import type { ApplicationTokenPort } from '../../../domain/ports/application-token.port.ts';
import type { ApplicationTokensRepositoryPort } from '../../../domain/ports/application-tokens-repository.port.ts';
import type { ApplicationsRepositoryPort } from '../../../domain/ports/applications-repository.port.ts';
import type { UtcDatePort } from '../../../domain/ports/utc-date.port.ts';
import { ApplicationTokenSchema } from '../../../domain/schemas/application/application-token.schema.ts';
import { APPLICATION_STATUS } from '../../../domain/types/application/status.type.ts';
import { KeyPrefix } from '../../../domain/value-objects/application/key-prefix.vo.ts';

export class AuthenticateApplicationTokenService {
    private readonly applicationTokensRepository: ApplicationTokensRepositoryPort;
    private readonly applicationsRepository: ApplicationsRepositoryPort;
    private readonly applicationTokenService: ApplicationTokenPort;
    private readonly utcDateService: UtcDatePort;

    constructor({
        applicationTokensRepository,
        applicationsRepository,
        applicationTokenService,
        utcDateService,
    }: {
        applicationTokensRepository: ApplicationTokensRepositoryPort;
        applicationsRepository: ApplicationsRepositoryPort;
        applicationTokenService: ApplicationTokenPort;
        utcDateService: UtcDatePort;
    }) {
        this.applicationTokensRepository = applicationTokensRepository;
        this.applicationsRepository = applicationsRepository;
        this.applicationTokenService = applicationTokenService;
        this.utcDateService = utcDateService;
    }

    /** Returns the verified tenant identity, or null for any rejected credential. */
    public async execute(token: string): Promise<string | null> {
        const parsed = ApplicationTokenSchema.safeParse(token);
        if (!parsed.success) {
            return null;
        }

        const prefixStart =
            APPLICATION_TOKEN_KEY_CONSTANT_PREFIX_LENGTH + APPLICATION_TOKEN_KEY_SEPARATOR.length;
        const keyPrefix = KeyPrefix.from(
            parsed.data.slice(prefixStart, prefixStart + APPLICATION_TOKEN_KEY_PREFIX_BYTES_LENGTH)
        );

        // lookup the credential by key prefix
        const credential = await this.applicationTokensRepository.findByKeyPrefix(keyPrefix);
        if (
            !credential ||
            credential.revokedAt !== null ||
            (credential.expiresAt !== null &&
                credential.expiresAt.getTime() <= this.utcDateService.now().getTime()) ||
            !this.applicationTokenService.validate(parsed.data, credential.keyHash.value)
        ) {
            return null;
        }

        // Suspension and soft deletion disable every credential owned by the application.
        const application = await this.applicationsRepository.findById(credential.applicationId);
        if (!application || application.status.value !== APPLICATION_STATUS.ACTIVE) {
            return null;
        }

        return credential.applicationId.value;
    }
}
