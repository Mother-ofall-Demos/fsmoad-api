import { AdminActionDeleteTokenByIdForApplicationByIdHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-delete-token-by-id-for-application-by-id/admin-action-delete-token-by-id-for-application-by-id.handler.ts';
import { AdminActionGetAllTokensHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-get-all-tokens/admin-action-get-all-tokens.handler.ts';
import { AdminActionGetAllTokensForApplicationByIdHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-get-all-tokens-for-application-by-id/admin-action-get-all-tokens-for-application-by-id.handler.ts';
import { AdminActionGetTokenByIdForApplicationByIdHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-get-token-by-id-for-application-by-id/admin-action-get-token-by-id-for-application-by-id.handler.ts';
import { AdminActionRevokeTokenByIdForApplicationByIdHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-revoke-token-by-id-for-application-by-id/admin-action-revoke-token-by-id-for-application-by-id.handler.ts';
import { AdminActionUpdateTokenByIdForApplicationByIdHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-update-token-by-id-for-application-by-id/admin-action-update-token-by-id-for-application-by-id.handler.ts';
import type { ApplicationToken } from '../../../../src/domain/entities/application/application-token.entity.ts';
import { createPaginatedResult } from '../../../../src/domain/shared/pagination.ts';
import { createMockApplicationTokensRepository } from '../../repositories/application-tokens.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import { createHandlerFixture } from '../../shared/handler-fixture.helper.ts';
import {
    createApplicationTokenDependencies,
    createApplicationTokenLookupDependencies,
} from './dependencies.helper.ts';

export function createAdminActionGetAllTokensFixture() {
    const applicationTokensRepository = createMockApplicationTokensRepository();
    applicationTokensRepository.getAllForAdmin.mockResolvedValue(
        createPaginatedResult([], 0, { page: 1, limit: 20 })
    );
    return createHandlerFixture(AdminActionGetAllTokensHandler, { applicationTokensRepository });
}

const applicationId = '8b376e46-c2fc-4f75-a224-5e11f8cf0101';

export function createAdminActionGetAllTokensForApplicationByIdFixture(
    tokens: ApplicationToken[] = []
) {
    const events: string[] = [];
    const dependencies = createApplicationTokenDependencies(applicationId);
    const { application, applicationsRepository, applicationTokensRepository } = dependencies;
    applicationsRepository.findById.mockImplementation(async () => {
        events.push('find');
        return application;
    });
    const page = createPaginatedResult(tokens, tokens.length, { page: 1, limit: 20 });
    applicationTokensRepository.getAll.mockImplementation(async () => {
        events.push('list');
        return page;
    });
    return {
        ...createHandlerFixture(AdminActionGetAllTokensForApplicationByIdHandler, dependencies),
        events,
        page,
    };
}

export function createAdminActionGetTokenByIdForApplicationByIdFixture() {
    const dependencies = createApplicationTokenLookupDependencies(applicationId);
    return createHandlerFixture(AdminActionGetTokenByIdForApplicationByIdHandler, dependencies);
}

const revokedAt = new Date('2026-11-14T10:00:00.000Z');

export function createAdminActionRevokeTokenByIdForApplicationByIdFixture() {
    const lookup = createApplicationTokenLookupDependencies(applicationId);
    const { token, applicationsRepository, applicationTokensRepository } = lookup;
    applicationTokensRepository.update.mockImplementation(
        async (_applicationId, updated) => updated
    );
    const utcDateService = createMockUtcDateService(() => revokedAt);
    const dependencies = { applicationsRepository, applicationTokensRepository, utcDateService };

    return {
        ...createHandlerFixture(AdminActionRevokeTokenByIdForApplicationByIdHandler, dependencies),
        token,
    };
}

export function createAdminActionUpdateTokenByIdForApplicationByIdFixture() {
    const dependencies = createApplicationTokenLookupDependencies(applicationId);
    const { applicationTokensRepository } = dependencies;
    applicationTokensRepository.update.mockImplementation(
        async (_applicationId, updated) => updated
    );

    return {
        ...createHandlerFixture(AdminActionUpdateTokenByIdForApplicationByIdHandler, dependencies),
    };
}

export function createAdminActionDeleteTokenByIdForApplicationByIdFixture() {
    const dependencies = createApplicationTokenDependencies(applicationId);
    dependencies.applicationTokensRepository.delete.mockResolvedValue();

    return createHandlerFixture(AdminActionDeleteTokenByIdForApplicationByIdHandler, dependencies);
}

export { applicationId, revokedAt };
