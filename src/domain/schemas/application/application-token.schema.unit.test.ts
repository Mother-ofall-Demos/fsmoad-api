import { describe, expect, test } from 'vitest';

import { createApplicationTokenRecord } from '../../../../test/helpers/factories/application-token.helper.ts';
import type { ApplicationDTOData } from './application.schema.ts';
import {
    ApplicationTokenCreateSchema,
    ApplicationTokenDTOSchema,
    ApplicationTokenKeyHashSchema,
    ApplicationTokenKeyPrefixSchema,
    ApplicationTokenKeySecretSchema,
    ApplicationTokenRecordSchema,
    ApplicationTokenSchema,
} from './application-token.schema.ts';

const application: ApplicationDTOData = {
    id: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
    name: 'Example',
    status: 'active',
    quotaBytes: '17179869184',
    usedBytes: '0',
    reservedBytes: '0',
    createdAt: '2026-11-07T10:00:00.000Z',
    updatedAt: '2026-11-07T10:00:00.000Z',
};

describe('application token schemas', () => {
    test.each([undefined, null, new Date('2027-01-01T10:00:00Z'), '2027-01-01T12:00:00+02:00'])(
        'normalizes creation expiry while preserving null and omission (%s)',
        (expiresAt) => {
            // ARRANGE
            // ACT
            const parsed = ApplicationTokenCreateSchema.parse({ name: 'Token', expiresAt });
            // ASSERT
            expect(parsed.expiresAt).toEqual(
                expiresAt == null ? expiresAt : new Date('2027-01-01T10:00:00Z')
            );
            if (expiresAt instanceof Date) expect(parsed.expiresAt).not.toBe(expiresAt);
        }
    );

    test.each(['', 'invalid', '2027-02-30T10:00:00Z', '2027-01-01', 0, new Date('invalid')])(
        'rejects malformed creation expiry rather than silently making it non-expiring (%o)',
        (expiresAt) => {
            // ARRANGE
            // ACT
            const actual = ApplicationTokenCreateSchema.safeParse({
                name: 'Token',
                expiresAt,
            }).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    test('validates persisted metadata with native dates and a binary hash', () => {
        // ARRANGE
        const record = createApplicationTokenRecord();
        // ACT
        const actual = ApplicationTokenRecordSchema.parse(record);

        // ASSERT
        expect(actual).toEqual(record);
        expect(
            ApplicationTokenRecordSchema.safeParse({ ...record, applicationId: 'invalid' }).success
        ).toBe(false);
        expect(
            ApplicationTokenRecordSchema.safeParse({
                ...record,
                expiresAt: record.expiresAt?.toISOString() ?? null,
            }).success
        ).toBe(false);
    });

    test('projects JSON-safe metadata and strips credential fields', () => {
        // ARRANGE
        const record = createApplicationTokenRecord();
        // ACT
        const dto = ApplicationTokenDTOSchema.parse({
            ...record,
            application,
            token: 'secret',
            keySecret: 'secret',
            expiresAt: record.expiresAt?.toISOString() ?? null,
            createdAt: record.createdAt.toISOString(),
        });
        // ASSERT
        expect(dto).not.toHaveProperty('keyHash');
        expect(dto).not.toHaveProperty('token');
        expect(dto).not.toHaveProperty('keySecret');
        expect(dto).not.toHaveProperty('applicationId');
        expect(dto).toMatchObject({
            application,
            revokedAt: null,
            lastUsedAt: null,
        });
        expect(
            ApplicationTokenDTOSchema.safeParse({ ...dto, createdAt: record.createdAt }).success
        ).toBe(false);
    });
    test('accepts an explicit null expiry in stored records and public metadata', () => {
        // ARRANGE
        const record = createApplicationTokenRecord({ expiresAt: null });
        // ACT
        const actual = ApplicationTokenRecordSchema.parse(record).expiresAt;

        // ASSERT
        expect(actual).toBeNull();
        const dto = ApplicationTokenDTOSchema.parse({
            ...record,
            application,
            createdAt: record.createdAt.toISOString(),
        });
        expect(dto.expiresAt).toBeNull();
        expect(dto).not.toHaveProperty('keyHash');
    });

    test('accepts a null application while stripping the persisted application ID', () => {
        // ARRANGE
        const record = createApplicationTokenRecord({ expiresAt: null });
        // ACT
        const dto = ApplicationTokenDTOSchema.parse({
            ...record,
            application: null,
            createdAt: record.createdAt.toISOString(),
        });

        // ASSERT
        expect(dto.application).toBeNull();
        expect(dto).not.toHaveProperty('applicationId');
    });

    test.each([
        undefined,
        application.id,
        { id: application.id },
        { ...application, quotaBytes: '-1' },
    ])('rejects a missing or malformed nested application DTO (%o)', (invalidApplication) => {
        // ARRANGE
        const record = createApplicationTokenRecord({ expiresAt: null });
        // ACT
        const actual = ApplicationTokenDTOSchema.safeParse({
            ...record,
            application: invalidApplication,
            createdAt: record.createdAt.toISOString(),
        }).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([undefined, 'invalid-date', new Date('invalid')])(
        'rejects a missing or invalid persisted expiry (%s)',
        (expiresAt) => {
            // ARRANGE
            // ACT
            const actual = ApplicationTokenRecordSchema.safeParse({
                ...createApplicationTokenRecord(),
                expiresAt,
            }).success;

            // ASSERT
            expect(actual).toBe(false);
        }
    );

    const keyPrefix = '0123456789abcdef';
    const keySecret = '0123456789abcdef'.repeat(4);
    const token = `fsmoad_${keyPrefix}_${keySecret}`;

    test('accepts the exact complete token and its component formats', () => {
        // ARRANGE
        // ACT
        const actual = ApplicationTokenKeyPrefixSchema.parse(keyPrefix);

        // ASSERT
        expect(actual).toBe(keyPrefix);
        expect(ApplicationTokenKeySecretSchema.parse(keySecret)).toBe(keySecret);
        expect(ApplicationTokenSchema.parse(token)).toBe(token);
        const hash = Buffer.alloc(32);
        expect(ApplicationTokenKeyHashSchema.parse(hash)).toBe(hash);
    });

    test.each([
        '',
        'a'.repeat(15),
        'a'.repeat(17),
        'g'.repeat(16),
        'A'.repeat(16),
        'a'.repeat(16) + '\n',
    ])('rejects invalid lookup prefixes (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = ApplicationTokenKeyPrefixSchema.safeParse(value).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([
        '',
        'a'.repeat(63),
        'a'.repeat(65),
        'g'.repeat(64),
        'A'.repeat(64),
        'a'.repeat(64) + '\n',
    ])('rejects invalid secrets (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = ApplicationTokenKeySecretSchema.safeParse(value).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([
        'fsmoad_a_b',
        `fsmoad${keyPrefix}_${keySecret}`,
        `other_${keyPrefix}_${keySecret}`,
        `fsmoad_${keyPrefix.toUpperCase()}_${keySecret}`,
        `fsmoad_${keyPrefix}_${keySecret.toUpperCase()}`,
        `fsmoad_${keyPrefix.slice(1)}_${keySecret}`,
        `fsmoad_${keyPrefix}0_${keySecret}`,
        `fsmoad_${keyPrefix}_${keySecret.slice(1)}`,
        `fsmoad_${keyPrefix}_${keySecret}0`,
        `fsmoad_${keyPrefix}-${keySecret}`,
        token + '\n',
        token + '_extra',
    ])('rejects malformed complete tokens (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = ApplicationTokenSchema.safeParse(value).success;

        // ASSERT
        expect(actual).toBe(false);
    });

    test.each([
        Buffer.alloc(0),
        Buffer.alloc(31),
        Buffer.alloc(33),
        new Uint8Array(32),
        '00'.repeat(32),
        null,
    ])('rejects invalid binary hashes (%j)', (value) => {
        // ARRANGE
        // ACT
        const actual = ApplicationTokenKeyHashSchema.safeParse(value).success;

        // ASSERT
        expect(actual).toBe(false);
    });
});
