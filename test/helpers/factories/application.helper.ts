import { Application } from '../../../src/domain/entities/application/application.entity.ts';
import type { ApplicationRecord } from '../../../src/domain/schemas/application/application.schema.ts';
import { Id } from '../../../src/domain/value-objects/application/id.vo.ts';
import { Name } from '../../../src/domain/value-objects/application/name.vo.ts';
import { QuotaBytes } from '../../../src/domain/value-objects/application/quota-bytes.vo.ts';
import { ReservedBytes } from '../../../src/domain/value-objects/application/reserved-bytes.vo.ts';
import { Status } from '../../../src/domain/value-objects/application/status.vo.ts';
import { UsedBytes } from '../../../src/domain/value-objects/application/used-bytes.vo.ts';

export function createApplicationRecord(
    overrides: Partial<ApplicationRecord> = {}
): ApplicationRecord {
    return {
        id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        name: 'Example',
        status: 'active',
        quotaBytes: '17179869184',
        usedBytes: '0',
        reservedBytes: '0',
        createdAt: new Date('2026-11-07T10:00:00.000Z'),
        updatedAt: new Date('2026-11-07T10:00:00.000Z'),
        ...overrides,
    };
}

export function createApplicationProperties(
    overrides: Partial<ApplicationRecord> = {}
): Parameters<typeof Application.from>[0] {
    const record = createApplicationRecord(overrides);
    return {
        id: Id.from(record.id),
        name: Name.from(record.name),
        status: Status.from(record.status),
        quotaBytes: QuotaBytes.from(record.quotaBytes),
        usedBytes: UsedBytes.from(record.usedBytes),
        reservedBytes: ReservedBytes.from(record.reservedBytes),
        createdAt: record.createdAt,
        updatedAt: record.updatedAt,
    };
}

export function createApplication(overrides: Partial<ApplicationRecord> = {}): Application {
    return Application.from(createApplicationProperties(overrides));
}

export function createApplicationRelation(
    applicationId: string | null,
    application?: Application | null
) {
    if (application !== undefined) return application;
    return applicationId === null ? null : createApplication({ id: applicationId });
}
