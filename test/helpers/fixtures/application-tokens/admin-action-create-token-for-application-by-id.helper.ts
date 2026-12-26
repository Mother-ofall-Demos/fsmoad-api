import { AdminActionCreateTokenForApplicationByIdHandler } from '../../../../src/application/use-cases/application-tokens/admin-action-create-token-for-application-by-id/admin-action-create-token-for-application-by-id.handler.ts';
import type { ApplicationStatus } from '../../../../src/domain/types/application/status.type.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createApplicationToken } from '../../factories/application-token.helper.ts';
import { createMockApplicationTokensRepository } from '../../repositories/application-tokens.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import {
    createGeneratedApplicationToken,
    createMockApplicationTokenService,
} from '../../services/application-token-service.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

const tokenId = '8b376e46-c2fc-4f75-a224-5e11f8cf0101';

const createdAt = new Date('2026-11-15T10:00:00Z');

export function createAdminActionCreateTokenForApplicationByIdFixture(
    status: ApplicationStatus = 'active'
) {
    const events: string[] = [];
    const application = createApplication({ id: applicationId, status });
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findByIdForUpdate.mockImplementation(async () => {
        events.push('lock');
        return application;
    });
    const applicationTokensRepository = createMockApplicationTokensRepository();
    applicationTokensRepository.insert.mockImplementation(async (_applicationId, token) => {
        events.push('insert');
        return createApplicationToken({
            id: token.id.value,
            applicationId: token.applicationId.value,
            application,
            name: token.name.value,
            keyPrefix: token.keyPrefix.value,
            keyHash: token.keyHash.value,
            expiresAt: token.expiresAt,
            createdAt: token.createdAt,
        });
    });
    const generated = createGeneratedApplicationToken();
    const applicationTokenService = createMockApplicationTokenService(generated);
    applicationTokenService.generate.mockImplementation(() => {
        events.push('generate');
        return generated;
    });
    const dependencies = {
        applicationsRepository,
        applicationTokensRepository,
        applicationTokenService,
        idGenerator: createMockIdGenerator(() => tokenId),
        utcDateService: createMockUtcDateService(() => createdAt),
    };
    const dbTransaction = createMockDbTransaction(dependencies, events);
    return {
        ...dependencies,
        application,
        dependencies,
        events,
        generated,
        dbTransaction,
        handler: new AdminActionCreateTokenForApplicationByIdHandler({ dbTransaction }),
    };
}

export { applicationId, createdAt, tokenId };
