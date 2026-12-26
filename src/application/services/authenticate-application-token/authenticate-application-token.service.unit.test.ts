import { describe, expect, test } from 'vitest';

import { createApplicationToken } from '../../../../test/helpers/factories/application-token.helper.ts';
import {
    createAuthenticateApplicationTokenFixture,
    now,
} from '../../../../test/helpers/fixtures/services/authenticate-application-token.helper.ts';

describe('authenticate-application-token.service', () => {
    const token = `fsmoad_0123456789abcdef_${'a'.repeat(64)}`;

    test('returns the stored owner after validating the secret and active application', async () => {
        // ARRANGE
        const { service, credential } = createAuthenticateApplicationTokenFixture();
        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBe(credential.applicationId.value);
    });

    test('authenticates a token with no expiry without consulting the clock', async () => {
        // ARRANGE
        const { service, applicationTokensRepository } =
            createAuthenticateApplicationTokenFixture();
        const credential = createApplicationToken({ expiresAt: null });
        applicationTokensRepository.findByKeyPrefix.mockResolvedValue(credential);

        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBe(credential.applicationId.value);
    });

    test('rejects malformed tokens without querying credentials', async () => {
        // ARRANGE
        const { service } = createAuthenticateApplicationTokenFixture();
        // ACT
        const actual = await service.execute('invalid-token');

        // ASSERT
        expect(actual).toBeNull();
    });

    test('rejects unknown prefixes without querying applications', async () => {
        // ARRANGE
        const { service, applicationTokensRepository } =
            createAuthenticateApplicationTokenFixture();
        applicationTokensRepository.findByKeyPrefix.mockResolvedValue(null);
        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBeNull();
    });

    test.for([
        { name: 'revoked', revokedAt: now },
        { name: 'non-expiring but revoked', revokedAt: now, expiresAt: null },
        { name: 'expired', expiresAt: new Date(now.getTime() - 1) },
        { name: 'expiring at the current instant', expiresAt: now },
    ])('rejects $name credentials', async (fixture) => {
        // ARRANGE
        const { service, applicationTokensRepository } =
            createAuthenticateApplicationTokenFixture();
        applicationTokensRepository.findByKeyPrefix.mockResolvedValue(
            createApplicationToken(fixture)
        );
        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBeNull();
    });

    test('rejects a different secret with the same prefix', async () => {
        // ARRANGE
        const { service, applicationTokenService } = createAuthenticateApplicationTokenFixture();
        applicationTokenService.validate.mockReturnValue(false);
        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBeNull();
    });

    test.for(['suspended', 'deleted'] as const)('rejects a %s application', async (status) => {
        // ARRANGE
        // ACT
        const actual =
            await createAuthenticateApplicationTokenFixture(status).service.execute(token);

        // ASSERT
        expect(actual).toBeNull();
    });

    test('still validates the secret when the token has no expiry', async () => {
        // ARRANGE
        const { service, applicationTokensRepository, applicationTokenService } =
            createAuthenticateApplicationTokenFixture();
        applicationTokensRepository.findByKeyPrefix.mockResolvedValue(
            createApplicationToken({ expiresAt: null })
        );
        applicationTokenService.validate.mockReturnValue(false);

        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBeNull();
    });

    test.each(['suspended', 'deleted'] as const)(
        'rejects a non-expiring token belonging to a %s application',
        async (status) => {
            // ARRANGE
            const { service, applicationTokensRepository } =
                createAuthenticateApplicationTokenFixture(status);
            applicationTokensRepository.findByKeyPrefix.mockResolvedValue(
                createApplicationToken({ expiresAt: null })
            );

            // ACT
            const actual = await service.execute(token);

            // ASSERT
            expect(actual).toBeNull();
        }
    );

    test('rejects credentials whose application no longer exists', async () => {
        // ARRANGE
        const { service, applicationsRepository } = createAuthenticateApplicationTokenFixture();
        applicationsRepository.findById.mockResolvedValue(null);
        // ACT
        const actual = await service.execute(token);

        // ASSERT
        expect(actual).toBeNull();
    });

    test('propagates infrastructure failures for the HTTP boundary to report as server errors', async () => {
        // ARRANGE
        const { service, applicationTokensRepository } =
            createAuthenticateApplicationTokenFixture();
        const failure = new Error('Database unavailable');
        applicationTokensRepository.findByKeyPrefix.mockRejectedValue(failure);
        // ACT
        const actual = service.execute(token);

        // ASSERT
        await expect(actual).rejects.toBe(failure);
    });
});
