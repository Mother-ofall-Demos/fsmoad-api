import { AdminActionChangeApplicationQuotaByIdHandler } from '../../../../src/application/use-cases/applications/admin-action-change-application-quota-by-id/admin-action-change-application-quota-by-id.handler.ts';
import { AdminActionCreateApplicationHandler } from '../../../../src/application/use-cases/applications/admin-action-create-application/admin-action-create-application.handler.ts';
import { AdminActionDeleteApplicationByIdHandler } from '../../../../src/application/use-cases/applications/admin-action-delete-application-by-id/admin-action-delete-application-by-id.handler.ts';
import { AdminActionGetAllApplicationsHandler } from '../../../../src/application/use-cases/applications/admin-action-get-all-applications/admin-action-get-all-applications.handler.ts';
import { AdminActionGetApplicationByIdHandler } from '../../../../src/application/use-cases/applications/admin-action-get-application-by-id/admin-action-get-application-by-id.handler.ts';
import { AdminActionUpdateApplicationByIdHandler } from '../../../../src/application/use-cases/applications/admin-action-update-application-by-id/admin-action-update-application-by-id.handler.ts';
import { AdminActionUpdateApplicationStatusByIdHandler } from '../../../../src/application/use-cases/applications/admin-action-update-application-status-by-id/admin-action-update-application-status-by-id.handler.ts';
import { GetApplicationQuotaStorageByIdHandler } from '../../../../src/application/use-cases/applications/get-application-quota-storage-by-id/get-application-quota-storage-by-id.handler.ts';
import { GetApplicationReservedStorageByIdHandler } from '../../../../src/application/use-cases/applications/get-application-reserved-storage-by-id/get-application-reserved-storage-by-id.handler.ts';
import { GetApplicationStorageByIdHandler } from '../../../../src/application/use-cases/applications/get-application-storage-by-id/get-application-storage-by-id.handler.ts';
import { GetApplicationUsedStorageByIdHandler } from '../../../../src/application/use-cases/applications/get-application-used-storage-by-id/get-application-used-storage-by-id.handler.ts';
import type { Application } from '../../../../src/domain/entities/application/application.entity.ts';
import type { ApplicationRecord } from '../../../../src/domain/schemas/application/application.schema.ts';
import { createPaginatedResult } from '../../../../src/domain/shared/pagination.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import { createHandlerFixture } from '../../shared/handler-fixture.helper.ts';
import { createApplicationUpdateDependencies } from '../application-update.helper.ts';
import { createQuotaAllocationDependencies } from '../system-quota.helper.ts';

export function createAdminActionCreateApplicationFixture(
    maximumBytes = 100n,
    allocatedBytes = 20n
) {
    const events: string[] = [];
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.insert.mockImplementation(async (application) => {
        events.push('insert');
        return application;
    });
    const quota = createQuotaAllocationDependencies(
        maximumBytes,
        allocatedBytes,
        applicationsRepository,
        events
    );
    const dependencies = {
        ...quota,
        applicationsRepository,
        idGenerator: createMockIdGenerator(() => '4e4e1819-911d-4cb7-a121-e9cc49cb5188'),
        utcDateService: createMockUtcDateService(() => new Date('2026-11-12T12:00:00Z')),
    };
    const dbTransaction = createMockDbTransaction(dependencies, events);
    return {
        dependencies,
        events,
        handler: new AdminActionCreateApplicationHandler({ dbTransaction }),
    };
}

export function createAdminActionDeleteApplicationByIdFixture() {
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.delete.mockImplementation(() => Promise.resolve());

    return {
        applicationsRepository,
        handler: new AdminActionDeleteApplicationByIdHandler({ applicationsRepository }),
    };
}

export function createAdminActionGetAllApplicationsFixture(applications: Application[] = []) {
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.getAll.mockImplementation(async (pagination, filters) => {
        const matches = applications.filter(
            (application) => !filters?.status || application.status.equals(filters.status)
        );
        return createPaginatedResult(matches, matches.length, {
            page: pagination?.page ?? 1,
            limit: pagination?.limit ?? 20,
        });
    });

    return {
        applicationsRepository,
        handler: new AdminActionGetAllApplicationsHandler({ applicationsRepository }),
    };
}

export function createApplicationLookupFixture<THandler>(
    Handler: new (dependencies: {
        applicationsRepository: ReturnType<typeof createMockApplicationsRepository>;
    }) => THandler
) {
    const applicationsRepository = createMockApplicationsRepository();
    applicationsRepository.findById.mockResolvedValue(null);
    return createHandlerFixture(Handler, { applicationsRepository });
}

export function createAdminActionGetApplicationByIdFixture() {
    return createApplicationLookupFixture(AdminActionGetApplicationByIdHandler);
}

export function createGetApplicationQuotaStorageByIdFixture() {
    return createApplicationLookupFixture(GetApplicationQuotaStorageByIdHandler);
}

export function createGetApplicationReservedStorageByIdFixture() {
    return createApplicationLookupFixture(GetApplicationReservedStorageByIdHandler);
}

export function createGetApplicationStorageByIdFixture() {
    return createApplicationLookupFixture(GetApplicationStorageByIdHandler);
}

export function createGetApplicationUsedStorageByIdFixture() {
    return createApplicationLookupFixture(GetApplicationUsedStorageByIdHandler);
}

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

const updatedAt = new Date('2026-11-14T10:00:00.000Z');

export function createApplicationUpdateFixture<THandler>(
    Handler: new (dependencies: ReturnType<typeof createApplicationUpdateDependencies>) => THandler,
    overrides: Partial<ApplicationRecord> = {}
) {
    return createHandlerFixture(
        Handler,
        createApplicationUpdateDependencies({ id: applicationId, ...overrides }, updatedAt)
    );
}

export function createAdminActionUpdateApplicationByIdFixture(
    overrides: Partial<ApplicationRecord> = {}
) {
    return createApplicationUpdateFixture(AdminActionUpdateApplicationByIdHandler, overrides);
}

export function createAdminActionUpdateApplicationStatusByIdFixture(
    overrides: Partial<ApplicationRecord> = {}
) {
    return createApplicationUpdateFixture(AdminActionUpdateApplicationStatusByIdHandler, overrides);
}

interface SetupOptions {
    maximumBytes?: bigint;
    allocatedBytes?: bigint;
    application?: Partial<ApplicationRecord>;
}

export function createAdminActionChangeApplicationQuotaByIdFixture({
    maximumBytes = 100n,
    allocatedBytes = 70n,
    application = {},
}: SetupOptions = {}) {
    const events: string[] = [];
    const applicationDependencies = createApplicationUpdateDependencies(
        {
            id: applicationId,
            quotaBytes: 40n,
            usedBytes: 10n,
            reservedBytes: 5n,
            ...application,
        },
        updatedAt
    );
    const dependencies = {
        ...applicationDependencies,
        ...createQuotaAllocationDependencies(
            maximumBytes,
            allocatedBytes,
            applicationDependencies.applicationsRepository,
            events
        ),
    };
    dependencies.applicationsRepository.findByIdForUpdate.mockImplementation(async () => {
        events.push('find');
        return dependencies.application;
    });
    dependencies.applicationsRepository.updateQuota.mockImplementation(
        async (updatedApplication) => {
            events.push('update');
            return updatedApplication;
        }
    );

    return {
        dependencies,
        events,
        handler: new AdminActionChangeApplicationQuotaByIdHandler({
            dbTransaction: createMockDbTransaction(dependencies, events),
        }),
    };
}

export { applicationId, updatedAt };
