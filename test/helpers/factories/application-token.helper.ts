import type { Application } from '../../../src/domain/entities/application/application.entity.ts';
import { ApplicationToken } from '../../../src/domain/entities/application/application-token.entity.ts';
import type { ApplicationTokenRecord } from '../../../src/domain/schemas/application/application-token.schema.ts';
import { Id } from '../../../src/domain/value-objects/application/id.vo.ts';
import { KeyHash } from '../../../src/domain/value-objects/application/key-hash.vo.ts';
import { KeyPrefix } from '../../../src/domain/value-objects/application/key-prefix.vo.ts';
import { Name } from '../../../src/domain/value-objects/application/name.vo.ts';
import { createApplicationRecord, createApplicationRelation } from './application.helper.ts';

export function createApplicationTokenRecord(
    overrides: Partial<ApplicationTokenRecord> = {}
): ApplicationTokenRecord {
    return {
        id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88',
        applicationId: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
        name: 'Example token',
        keyPrefix: '0123456789abcdef',
        keyHash: Buffer.from(
            'c4032606d48582e37dabb67f3f5dc88adfacb4e34c4a02b2aeb4acfb3fcd8951',
            'hex'
        ),
        expiresAt: new Date('2026-12-08T10:00:00Z'),
        revokedAt: null,
        lastUsedAt: null,
        createdAt: new Date('2026-11-08T10:00:00Z'),
        ...overrides,
    };
}

export function createApplicationTokenRecordWithApplication(
    overrides: Partial<ApplicationTokenRecord> = {}
) {
    const record = createApplicationTokenRecord(overrides);
    return { ...record, application: createApplicationRecord({ id: record.applicationId }) };
}

type ApplicationTokenOverrides = Partial<ApplicationTokenRecord> & {
    application?: Application | null;
};

export function createApplicationTokenProperties(
    overrides: ApplicationTokenOverrides = {}
): Parameters<typeof ApplicationToken.from>[0] {
    const { application, ...recordOverrides } = overrides;
    const record = createApplicationTokenRecord(recordOverrides);
    return {
        id: Id.from(record.id),
        applicationId: Id.from(record.applicationId),
        application: createApplicationRelation(record.applicationId, application),
        name: Name.from(record.name),
        keyPrefix: KeyPrefix.from(record.keyPrefix),
        keyHash: KeyHash.from(record.keyHash),
        expiresAt: record.expiresAt,
        revokedAt: record.revokedAt,
        lastUsedAt: record.lastUsedAt,
        createdAt: record.createdAt,
    };
}

export function createApplicationToken(
    overrides: ApplicationTokenOverrides = {}
): ApplicationToken {
    return ApplicationToken.from(createApplicationTokenProperties(overrides));
}
