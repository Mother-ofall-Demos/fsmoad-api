import { createApplication } from '../../factories/application.helper.ts';
import { createApplicationToken } from '../../factories/application-token.helper.ts';
import { createMockApplicationTokensRepository } from '../../repositories/application-tokens.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';

export function createApplicationTokenDependencies(applicationId: string) {
    const application = createApplication({ id: applicationId });
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findById.mockResolvedValue(application);
    const applicationTokensRepository = createMockApplicationTokensRepository();
    return { application, applicationsRepository, applicationTokensRepository };
}

export function createApplicationTokenLookupDependencies(applicationId: string) {
    const dependencies = createApplicationTokenDependencies(applicationId);
    const token = createApplicationToken();
    dependencies.applicationTokensRepository.findById.mockResolvedValue(token);
    return { ...dependencies, token };
}
