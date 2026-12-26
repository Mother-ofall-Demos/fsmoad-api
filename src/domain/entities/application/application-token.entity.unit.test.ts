import { describe, expect, test, vi } from 'vitest';

import { createApplication } from '../../../../test/helpers/factories/application.helper.ts';
import {
    createApplicationToken,
    createApplicationTokenProperties,
} from '../../../../test/helpers/factories/application-token.helper.ts';
import { DomainError } from '../../errors/domain.error.ts';
import { Id } from '../../value-objects/application/id.vo.ts';
import { KeyHash } from '../../value-objects/application/key-hash.vo.ts';
import { KeyPrefix } from '../../value-objects/application/key-prefix.vo.ts';
import { Name } from '../../value-objects/application/name.vo.ts';
import { ApplicationToken } from './application-token.entity.ts';

describe('ApplicationToken', () => {
    const identity = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
    const instant = new Date('2026-11-08T10:00:00.000Z');
    const properties = {
        applicationId: Id.from('8b376e46-c2fc-4f75-a224-5e11f8cf0101'),
        name: Name.from('Deployment token'),
        keyPrefix: KeyPrefix.from('0123456789abcdef'),
        keyHash: KeyHash.from(
            Buffer.from('c4032606d48582e37dabb67f3f5dc88adfacb4e34c4a02b2aeb4acfb3fcd8951', 'hex')
        ),
        expiresAt: new Date('2026-11-09T10:00:00.000Z'),
    };

    test('creates a canonical token identity and initializes lifecycle fields using the injected clock', () => {
        // ARRANGE
        const generate = vi.fn(() => identity.toUpperCase());
        const now = vi.fn(() => instant);

        // ACT
        const token = ApplicationToken.create(properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(token.id).toBeInstanceOf(Id);
        expect(token).toMatchObject({
            ...properties,
            id: {
                value: identity,
            },
            application: null,
            revokedAt: null,
            lastUsedAt: null,
            createdAt: instant,
        });
        expect(token.id.equals(properties.applicationId)).toBe(false);
    });

    test('creates a token with no expiration', () => {
        // ARRANGE
        // ACT
        const token = ApplicationToken.create(
            { ...properties, expiresAt: null },
            { idGenerator: { generate: () => identity }, utcDateService: { now: () => instant } }
        );

        // ASSERT
        expect(token).toMatchObject({
            expiresAt: null,
            revokedAt: null,
        });
    });

    test.each([null, new Date('2020-01-01T00:00:00.000Z')])(
        'revokes a token using the injected clock while preserving all other fields (expiry: %s)',
        (expiresAt) => {
            // ARRANGE
            const token = createApplicationToken({
                expiresAt,
                lastUsedAt: new Date('2026-11-07T10:00:00.000Z'),
            });
            const original = {
                id: token.id,
                applicationId: token.applicationId,
                application: token.application,
                name: token.name,
                keyPrefix: token.keyPrefix,
                keyHash: token.keyHash,
                expiresAt: token.expiresAt,
                lastUsedAt: token.lastUsedAt,
                createdAt: token.createdAt,
            };
            const now = vi.fn(() => instant);

            // ACT
            token.revoke({ utcDateService: { now } });

            // ASSERT
            expect(token.revokedAt).toBe(instant);
            expect(token).toMatchObject(original);
        }
    );

    test('preserves an existing revocation timestamp without consulting the clock', () => {
        // ARRANGE
        const token = createApplicationToken({ revokedAt: instant });
        const now = vi.fn(() => new Date('2026-11-14T10:00:00.000Z'));

        // ACT
        token.revoke({ utcDateService: { now } });

        // ASSERT
        expect(token.revokedAt).toBe(instant);
    });

    test('leaves an unrevoked token unchanged if the clock fails', () => {
        // ARRANGE
        const token = createApplicationToken();
        const error = new Error('Clock unavailable');
        const now = vi.fn(() => {
            throw error;
        });

        // ACT
        const act = token.revoke.bind(token, { utcDateService: { now } });

        // ASSERT
        expect(act).toThrow(error);
        expect(token.revokedAt).toBeNull();
    });

    test.each([null, new Date('2020-01-01T00:00:00.000Z')])(
        'updates only the name while preserving credentials, ownership, and lifecycle dates (expiry: %s)',
        (expiresAt) => {
            // ARRANGE
            const token = createApplicationToken({
                expiresAt,
                revokedAt: instant,
                lastUsedAt: new Date('2026-11-07T10:00:00.000Z'),
            });
            const original = {
                id: token.id,
                applicationId: token.applicationId,
                application: token.application,
                keyPrefix: token.keyPrefix,
                keyHash: token.keyHash,
                expiresAt: token.expiresAt,
                revokedAt: token.revokedAt,
                lastUsedAt: token.lastUsedAt,
                createdAt: token.createdAt,
            };
            const name = Name.from('Renamed token');

            // ACT
            token.updateDetails({ name });

            // ASSERT
            expect(token.name).toBe(name);
            expect(token).toMatchObject(original);
        }
    );

    test.each([
        { state: 'unused', expiresAt: properties.expiresAt, revokedAt: null, lastUsedAt: null },
        {
            state: 'used',
            expiresAt: properties.expiresAt,
            revokedAt: null,
            lastUsedAt: new Date('2026-11-07T10:00:00.000Z'),
        },
        {
            state: 'revoked',
            expiresAt: properties.expiresAt,
            revokedAt: instant,
            lastUsedAt: new Date('2026-11-07T10:00:00.000Z'),
        },
        { state: 'non-expiring', expiresAt: null, revokedAt: null, lastUsedAt: null },
    ])(
        'rehydrates a $state token without resetting its persisted properties',
        ({ expiresAt, revokedAt, lastUsedAt }) => {
            // ARRANGE
            const persisted = createApplicationTokenProperties({
                name: 'Deployment token',
                application: createApplication({ id: properties.applicationId.value }),
                expiresAt,
                revokedAt,
                lastUsedAt,
                createdAt: new Date('2026-11-06T10:00:00.000Z'),
            });

            // ACT
            const token = ApplicationToken.from(persisted);

            // ASSERT
            expect(token).toMatchObject(persisted);
        }
    );

    test.each([undefined, null])(
        'rehydrates ownership without a loaded application (%s)',
        (application) => {
            // ARRANGE
            // ACT
            const token = ApplicationToken.from({
                ...createApplicationTokenProperties(),
                application,
            });

            // ASSERT
            expect(token).toMatchObject({
                applicationId: properties.applicationId,
                application: null,
            });
        }
    );

    test('rejects an invalid generated identity before reading the clock', () => {
        // ARRANGE
        const generate = vi.fn(() => 'invalid-id');
        const now = vi.fn(() => instant);

        // ACT
        const act = ApplicationToken.create.bind(ApplicationToken, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(DomainError);
    });

    test('propagates identity generation failures without consulting the clock', () => {
        // ARRANGE
        const error = new Error('Identity generation failed');
        const generate = vi.fn(() => {
            throw error;
        });
        const now = vi.fn(() => instant);

        // ACT
        const act = ApplicationToken.create.bind(ApplicationToken, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(error);
    });

    test('propagates clock failures without retrying identity generation', () => {
        // ARRANGE
        const error = new Error('Clock unavailable');
        const generate = vi.fn(() => identity);
        const now = vi.fn(() => {
            throw error;
        });

        // ACT
        const act = ApplicationToken.create.bind(ApplicationToken, properties, {
            idGenerator: { generate },
            utcDateService: { now },
        });

        // ASSERT
        expect(act).toThrow(error);
    });
});
