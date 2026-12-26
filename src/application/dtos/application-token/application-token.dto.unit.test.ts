import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../test/helpers/factories/application-token.helper.ts';
import { toApplicationTokenDTO } from './application-token.dto.ts';

describe('toApplicationTokenDTO', () => {
    test.each([false, true])(
        'serializes nullable lifecycle metadata without credential material (%s)',
        (used) => {
            // ARRANGE
            const instant = new Date('2026-11-09T10:00:00Z');
            const application = createApplication({
                id: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
                name: 'Token owner',
                quotaBytes: 10_000_000_000_000_000n,
                usedBytes: 123n,
                reservedBytes: 456n,
            });
            const token = createApplicationToken({
                application,
                revokedAt: used ? instant : null,
                lastUsedAt: used ? instant : null,
            });
            const dto = toApplicationTokenDTO(token);
            const serialized = JSON.stringify(dto);
            // ACT
            const actual = JSON.parse(serialized);

            // ASSERT
            expect(actual).toEqual({
                id: token.id.value,
                application: {
                    id: token.applicationId.value,
                    name: 'Token owner',
                    status: 'active',
                    quotaBytes: '10000000000000000',
                    usedBytes: '123',
                    reservedBytes: '456',
                    createdAt: '2026-11-07T10:00:00.000Z',
                    updatedAt: '2026-11-07T10:00:00.000Z',
                },
                name: token.name.value,
                keyPrefix: token.keyPrefix.value,
                expiresAt: token.expiresAt?.toISOString() ?? null,
                revokedAt: used ? instant.toISOString() : null,
                lastUsedAt: used ? instant.toISOString() : null,
                createdAt: token.createdAt.toISOString(),
            });
            expect(dto).not.toHaveProperty('applicationId');
            expect(dto).not.toHaveProperty('keyHash');
            expect(dto).not.toHaveProperty('token');
            expect(dto).not.toHaveProperty('keySecret');
        }
    );

    test('serializes a non-expiring token with an explicit null expiry', () => {
        // ARRANGE
        const token = createApplicationToken({ expiresAt: null });
        const dto = toApplicationTokenDTO(token);
        // ACT
        const serialized = JSON.stringify(dto);

        // ASSERT
        expect(dto.expiresAt).toBeNull();
        expect(JSON.parse(serialized)).toMatchObject({ expiresAt: null });
        expect(dto).not.toHaveProperty('keyHash');
    });

    test('serializes an unloaded application as null without exposing its foreign key', () => {
        // ARRANGE
        const token = createApplicationToken({ application: null });
        const serialized = JSON.stringify(toApplicationTokenDTO(token));
        // ACT
        const dto = JSON.parse(serialized);

        // ASSERT
        expect(token.applicationId.value).toBe('8b376e46-c2fc-4f75-a224-5e11f8cf0101');
        expect(dto.application).toBeNull();
        expect(dto).not.toHaveProperty('applicationId');
        expect(dto).not.toHaveProperty('keyHash');
        expect(dto).not.toHaveProperty('token');
        expect(dto).not.toHaveProperty('keySecret');
    });
});
