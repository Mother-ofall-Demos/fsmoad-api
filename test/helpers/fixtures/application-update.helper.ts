import type { ApplicationRecord } from '../../../src/domain/schemas/application/application.schema.ts';
import { createApplication } from '../factories/application.helper.ts';
import { createMockApplicationsRepository } from '../repositories/applications.helper.ts';
import { createMockUtcDateService } from '../services/utc-date.helper.ts';

export function createApplicationUpdateDependencies(
    overrides: Partial<ApplicationRecord>,
    updatedAt: Date
) {
    const application = createApplication(overrides);
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findById.mockResolvedValue(application);
    applicationsRepository.update.mockImplementation(
        async (updatedApplication) => updatedApplication
    );

    return {
        application,
        applicationsRepository,
        utcDateService: createMockUtcDateService(updatedAt),
    };
}
