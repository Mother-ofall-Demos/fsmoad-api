import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import {
    applicationId,
    createAdminActionRevokeTokenByIdForApplicationByIdFixture,
    revokedAt,
} from '../../../../../test/helpers/fixtures/application-tokens/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { toApplicationTokenDTO } from '../../../dtos/application-token/application-token.dto.ts';
import { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

const tokenId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
const command = { applicationId, tokenId };

describe('AdminActionRevokeTokenByIdForApplicationByIdHandler', () => {
    test('revokes the scoped token using normalized IDs, the injected clock, and repository update', async () => {
        // ARRANGE
        const { handler, token, applicationsRepository, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        const original = toApplicationTokenDTO(token);

        // ACT
        const actual = await handler.execute({
            applicationId: applicationId.toUpperCase(),
            tokenId: tokenId.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(success({ ...original, revokedAt: revokedAt.toISOString() }));

        expect(applicationTokensRepository.revoke).toHaveBeenCalledExactlyOnceWith(
            Id.from(applicationId),
            token
        );

        expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
        expect(applicationsRepository.updateStatus).not.toHaveBeenCalled();
    });

    test('preserves the initial revocation timestamp on repeated requests', async () => {
        // ARRANGE
        const { handler, token, applicationTokensRepository, utcDateService } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();

        const first = await handler.execute(command);
        utcDateService.now.mockReturnValueOnce(new Date('2026-11-15T10:00:00.000Z'));

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(first);
        expect(token.revokedAt).toBe(revokedAt);

        expect(applicationTokensRepository.revoke).toHaveBeenCalledTimes(2);
    });

    test('returns the persisted metadata rather than the initially loaded token', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        const persisted = createApplicationToken({
            revokedAt,
            application: createApplication({ id: applicationId, name: 'Latest application name' }),
            lastUsedAt: new Date('2026-11-13T10:00:00.000Z'),
        });
        applicationTokensRepository.revoke.mockResolvedValueOnce(persisted);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(toApplicationTokenDTO(persisted)));
    });

    test.each(['missing', 'deleted', 'suspended'] as const)(
        'rejects a %s application before reading or updating its tokens',
        async (state) => {
            // ARRANGE
            const { handler, applicationsRepository, applicationTokensRepository } =
                createAdminActionRevokeTokenByIdForApplicationByIdFixture();
            applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(
                state === 'missing' ? null : createApplication({ id: applicationId, status: state })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(state === 'suspended' ? APPLICATION_SUSPENDED : APPLICATION_NOT_FOUND)
            );

            expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        }
    );

    test('returns token-not-found without writing when the scoped token is missing', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.findById.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_TOKEN_NOT_FOUND));
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
    });

    test('returns token-not-found if the token disappears before the update', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.revoke.mockRejectedValueOnce(
            new EntityNotFoundError('ApplicationToken', tokenId)
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_TOKEN_NOT_FOUND));
    });

    test.each(['applicationId', 'tokenId'] as const)(
        'rejects an invalid %s before accessing persistence',
        async (field) => {
            // ARRANGE
            const { handler, applicationTokensRepository } =
                createAdminActionRevokeTokenByIdForApplicationByIdFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);

            expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        }
    );

    test('propagates application lookup failures without accessing tokens', async () => {
        // ARRANGE
        const { handler, applicationsRepository, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        const error = new Error('Application lookup failed');
        applicationsRepository.findByIdForUpdate.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
    });

    test('propagates token lookup failures without updating', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        const error = new Error('Token lookup failed');
        applicationTokensRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
    });

    test('propagates clock failures without revoking or persisting the token', async () => {
        // ARRANGE
        const { handler, token, utcDateService, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        const error = new Error('Clock unavailable');
        utcDateService.now.mockImplementationOnce(() => {
            throw error;
        });

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(token.revokedAt).toBeNull();
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
    });

    test('propagates unexpected update failures', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionRevokeTokenByIdForApplicationByIdFixture();
        const error = new Error('Token update failed');
        applicationTokensRepository.revoke.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
