import type { ApplicationToken } from '../entities/application/application-token.entity.ts';
import type { PaginatedResult, PaginationInput } from '../schemas/pagination.schema.ts';
import type { KeyPrefix } from '../value-objects/application/key-prefix.vo.ts';
import type { PagePaginationRepositoryPort } from './page-pagination-repository.port.ts';

/** Application-scoped persistence with explicit administrative and credential-discovery queries. */
export interface ApplicationTokensRepositoryPort extends Omit<
    PagePaginationRepositoryPort<ApplicationToken, [], ApplicationToken['applicationId']>,
    'update'
> {
    /** Administrative listing across all applications and credential lifecycle states. */
    getAllForAdmin(pagination?: PaginationInput): Promise<PaginatedResult<ApplicationToken>>;
    getAll(
        applicationId: ApplicationToken['applicationId'],
        pagination?: PaginationInput
    ): Promise<PaginatedResult<ApplicationToken>>;
    findById(
        applicationId: ApplicationToken['applicationId'],
        id: ApplicationToken['id']
    ): Promise<ApplicationToken | null>;
    /** Global credential discovery only; authentication and authorization are separate responsibilities. */
    findByKeyPrefix(keyPrefix: KeyPrefix): Promise<ApplicationToken | null>;
    insert(
        applicationId: ApplicationToken['applicationId'],
        token: ApplicationToken
    ): Promise<ApplicationToken>;
    updateName(
        applicationId: ApplicationToken['applicationId'],
        token: ApplicationToken
    ): Promise<ApplicationToken>;
    /** Records the first revocation time and returns the stored token. */
    revoke(
        applicationId: ApplicationToken['applicationId'],
        token: ApplicationToken
    ): Promise<ApplicationToken>;
    /** Physical removal of a token row. */
    delete(
        applicationId: ApplicationToken['applicationId'],
        id: ApplicationToken['id']
    ): Promise<void>;
}
