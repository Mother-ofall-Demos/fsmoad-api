import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import {
    applicationId,
    createAdminActionGetTokenByIdForApplicationByIdFixture,
} from '../../../../../test/helpers/fixtures/application-tokens/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

const tokenId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
const command = { applicationId, tokenId };

describe('AdminActionGetTokenByIdForApplicationByIdHandler', () => {
    test('returns only public token metadata and scopes the lookup by both normalized IDs without locking or writing', async () => {
        // ARRANGE
        const { handler, application, applicationsRepository, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();

        // ACT
        const actual = await handler.execute({
            applicationId: applicationId.toUpperCase(),
            tokenId: tokenId.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(
            success({
                id: tokenId,
                application: toApplicationDTO(application),
                name: 'Example token',
                keyPrefix: '0123456789abcdef',
                expiresAt: '2026-12-08T10:00:00.000Z',
                revokedAt: null,
                lastUsedAt: null,
                createdAt: '2026-11-08T10:00:00.000Z',
            })
        );

        expect(applicationsRepository.insert).not.toHaveBeenCalled();
        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
        expect(applicationsRepository.updateStatus).not.toHaveBeenCalled();
        expect(applicationsRepository.updateQuota).not.toHaveBeenCalled();
        expect(applicationsRepository.delete).not.toHaveBeenCalled();
        expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
    });

    test('preserves a null expiry as non-expiring metadata', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.findById.mockResolvedValueOnce(
            createApplicationToken({ expiresAt: null })
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { expiresAt: null },
        });
    });

    test('allows administrators to inspect expired and revoked token metadata without changing lifecycle dates', async () => {
        // ARRANGE
        const { handler, application, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        const token = createApplicationToken({
            expiresAt: new Date('2020-01-01T10:00:00Z'),
            revokedAt: new Date('2026-11-10T10:00:00Z'),
            lastUsedAt: new Date('2026-11-09T10:00:00Z'),
        });
        applicationTokensRepository.findById.mockResolvedValueOnce(token);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(
            success({
                id: tokenId,
                application: toApplicationDTO(application),
                name: 'Example token',
                keyPrefix: '0123456789abcdef',
                expiresAt: '2020-01-01T10:00:00.000Z',
                revokedAt: '2026-11-10T10:00:00.000Z',
                lastUsedAt: '2026-11-09T10:00:00.000Z',
                createdAt: '2026-11-08T10:00:00.000Z',
            })
        );
        expect(token.expiresAt?.toISOString()).toBe('2020-01-01T10:00:00.000Z');
        expect(token.revokedAt?.toISOString()).toBe('2026-11-10T10:00:00.000Z');
        expect(token.lastUsedAt?.toISOString()).toBe('2026-11-09T10:00:00.000Z');
    });

    test.each(['missing', 'deleted', 'suspended'] as const)(
        'rejects a %s application before querying its tokens',
        async (state) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createAdminActionGetTokenByIdForApplicationByIdFixture();
            applicationsRepository.findById.mockResolvedValueOnce(
                state === 'missing' ? null : createApplication({ id: applicationId, status: state })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(state === 'suspended' ? APPLICATION_SUSPENDED : APPLICATION_NOT_FOUND)
            );
        }
    );

    test('returns token-not-found when the scoped repository cannot find the requested token', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.findById.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_TOKEN_NOT_FOUND));
    });

    test.each(
        (['applicationId', 'tokenId'] as const).flatMap((field) =>
            ['', 'not-a-uuid'].map((value) => ({ field, value }))
        )
    )(
        'rejects invalid $field before querying either repository ($value)',
        async ({ field, value }) => {
            // ARRANGE
            const { handler } = createAdminActionGetTokenByIdForApplicationByIdFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: value });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test('snapshots both IDs before asynchronous lookups so caller mutation cannot redirect the token query', async () => {
        // ARRANGE
        const { handler, application, token, applicationsRepository, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        const input = { ...command };
        applicationsRepository.findById.mockImplementationOnce(async () => {
            input.applicationId = 'aa6249fe-e44a-4858-b218-292b95aa0b6b';
            input.tokenId = '22222222-2222-4222-8222-222222222222';
            return application;
        });
        applicationTokensRepository.findById.mockImplementation(async (owner, id) =>
            owner.value === applicationId && id.value === tokenId ? token : null
        );

        // ACT
        const result = await handler.execute(input);

        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { id: tokenId } });
    });

    test('propagates application lookup failures without querying token metadata', async () => {
        // ARRANGE
        const { handler, applicationsRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        const error = new Error('Application lookup failed');
        applicationsRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test('propagates token lookup failures instead of reporting token-not-found', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        const error = new Error('Token lookup failed');
        applicationTokensRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });

    test('propagates invalid stored metadata instead of returning a malformed DTO', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionGetTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.findById.mockResolvedValueOnce(
            createApplicationToken({ createdAt: new Date('invalid') })
        );

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(RangeError);
    });
});
