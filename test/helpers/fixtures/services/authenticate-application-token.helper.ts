import { AuthenticateApplicationTokenService } from '../../../../src/application/services/authenticate-application-token/authenticate-application-token.service.ts';
import type { ApplicationStatus } from '../../../../src/domain/types/application/status.type.ts';
import { createApplication } from '../../factories/application.helper.ts';
import { createApplicationToken } from '../../factories/application-token.helper.ts';
import { createMockApplicationTokensRepository } from '../../repositories/application-tokens.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import { createMockApplicationTokenService } from '../../services/application-token-service.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';

const now = new Date('2026-11-09T10:00:00Z');

export function createAuthenticateApplicationTokenFixture(status: ApplicationStatus = 'active') {
    const credential = createApplicationToken();
    const application = createApplication({
        id: credential.applicationId.value,
        status,
        createdAt: now,
        updatedAt: now,
    });
    const applicationTokensRepository = createMockApplicationTokensRepository();
    applicationTokensRepository.findByKeyPrefix.mockResolvedValue(credential);
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findById.mockResolvedValue(application);
    const dependencies = {
        applicationTokensRepository,
        applicationsRepository,
        applicationTokenService: createMockApplicationTokenService(),
        utcDateService: createMockUtcDateService(() => now),
    };
    return {
        ...dependencies,
        credential,
        service: new AuthenticateApplicationTokenService(dependencies),
    };
}

export { now };
