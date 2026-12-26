import { describe, expect, test } from 'vitest';

import { createApplicationRecord } from '../../../../test/helpers/factories/application.helper.ts';
import {
    createApplicationTokenRecord,
    createApplicationTokenRecordWithApplication,
} from '../../../../test/helpers/factories/application-token.helper.ts';
import { toApplicationDTO } from '../../../application/dtos/application/application.dto.ts';
import { toApplicationTokenDTO } from '../../../application/dtos/application-token/application-token.dto.ts';
import { createApplicationMapper } from './application.mapper.ts';
import { createApplicationTokenMapper } from './application-token.mapper.ts';

describe('application token mapper', () => {
    const mapper = createApplicationTokenMapper(
        toApplicationTokenDTO,
        createApplicationMapper(toApplicationDTO)
    );

    test.each([false, true])(
        'round-trips binary hashes and nullable dates without sharing mutable persistence values (%s)',
        (used) => {
            // ARRANGE
            const instant = new Date('2026-11-09T10:00:00Z');
            const record = createApplicationTokenRecord({
                revokedAt: used ? instant : null,
                lastUsedAt: used ? instant : null,
            });
            const loaded = createApplicationTokenRecordWithApplication(record);
            // ACT
            const token = mapper.toDomain(loaded);
            // ASSERT
            expect(token.application?.id.value).toBe(record.applicationId);
            expect(token.application?.createdAt).not.toBe(loaded.application.createdAt);
            const persisted = mapper.toPersistence(token);
            expect(persisted).toEqual(record);
            expect(token.keyHash.value).toEqual(record.keyHash);
            expect(token.createdAt).not.toBe(record.createdAt);
            expect(token.expiresAt).not.toBe(record.expiresAt);
            expect(persisted.createdAt).not.toBe(token.createdAt);
            expect(persisted.expiresAt).not.toBe(token.expiresAt);
            if (used) {
                expect(token.revokedAt).not.toBe(record.revokedAt);
                expect(token.lastUsedAt).not.toBe(record.lastUsedAt);
                expect(persisted.revokedAt).not.toBe(token.revokedAt);
                expect(persisted.lastUsedAt).not.toBe(token.lastUsedAt);
            }
            record.keyHash.fill(0);
            record.createdAt.setUTCFullYear(2000);
            persisted.keyHash.fill(1);
            persisted.createdAt.setUTCFullYear(2001);
            expect(token.keyHash.value).not.toEqual(record.keyHash);
            expect(token.keyHash.value).not.toEqual(persisted.keyHash);
            expect(token.createdAt.getUTCFullYear()).toBe(2026);
            expect(mapper.toDTO(token)).toEqual(toApplicationTokenDTO(token));
            expect(mapper.toDTO(token)).not.toHaveProperty('keyHash');
            expect(persisted).not.toHaveProperty('application');
        }
    );

    test('round-trips null expiry without converting it to an epoch date', () => {
        // ARRANGE
        const record = createApplicationTokenRecord({ expiresAt: null });
        // ACT
        const token = mapper.toDomain(createApplicationTokenRecordWithApplication(record));

        // ASSERT
        expect(token.expiresAt).toBeNull();
        expect(mapper.toPersistence(token)).toEqual(record);
        expect(mapper.toDTO(token).expiresAt).toBeNull();
    });

    test.each([undefined, null])(
        'round-trips the foreign key when the application relation is not loaded (%s)',
        (application) => {
            // ARRANGE
            const record = createApplicationTokenRecord();
            const unloaded = { ...record, application };
            // ACT
            const token = mapper.toDomain(unloaded);

            // ASSERT
            expect(token).toMatchObject({
                applicationId: {
                    value: record.applicationId,
                },
                application: null,
            });

            expect(mapper.toPersistence(token)).toEqual(record);
            expect(mapper.toPersistence(token)).not.toHaveProperty('application');
            expect(mapper.toDTO(token).application).toBeNull();
            expect(mapper.toDTO(token)).not.toHaveProperty('applicationId');
        }
    );

    test.each([
        { applicationId: 'invalid' },
        { name: '' },
        { keyPrefix: 'too-short' },
        { keyHash: Buffer.alloc(31) },
        { createdAt: '2026-11-08' },
        { application: {} },
        { application: createApplicationRecord() },
    ])('rejects malformed database records (%j)', (invalid) => {
        // ARRANGE
        // ACT
        const act = mapper.toDomain.bind(mapper, {
            ...createApplicationTokenRecordWithApplication(),
            ...invalid,
        } as Parameters<typeof mapper.toDomain>[0]);

        // ASSERT
        expect(act).toThrow();
    });
});
