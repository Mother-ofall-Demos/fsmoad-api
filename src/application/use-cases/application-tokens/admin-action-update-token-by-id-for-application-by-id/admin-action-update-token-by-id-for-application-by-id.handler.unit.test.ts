import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import {
    applicationId,
    createAdminActionUpdateTokenByIdForApplicationByIdFixture,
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
const command = { applicationId, tokenId, name: 'Renamed token' };

describe('AdminActionUpdateTokenByIdForApplicationByIdHandler', () => {
    test('renames the scoped token using normalized IDs and the repository update method', async () => {
        // ARRANGE
        const { handler, token, applicationsRepository, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        const original = toApplicationTokenDTO(token);

        // ACT
        const actual = await handler.execute({
            ...command,
            applicationId: applicationId.toUpperCase(),
            tokenId: tokenId.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(success({ ...original, name: command.name }));

        expect(applicationTokensRepository.updateName).toHaveBeenCalledExactlyOnceWith(
            Id.from(applicationId),
            token
        );
        expect(token.name.value).toBe(command.name);
        expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
        expect(applicationsRepository.updateStatus).not.toHaveBeenCalled();
    });

    test('returns the persisted metadata rather than the initially loaded token', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        const persisted = createApplicationToken({
            name: command.name,
            application: createApplication({ id: applicationId, name: 'Latest application name' }),
            lastUsedAt: new Date('2026-11-14T10:00:00.000Z'),
        });
        applicationTokensRepository.updateName.mockResolvedValueOnce(persisted);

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
                createAdminActionUpdateTokenByIdForApplicationByIdFixture();
            applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(
                state === 'missing' ? null : createApplication({ id: applicationId, status: state })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(state === 'suspended' ? APPLICATION_SUSPENDED : APPLICATION_NOT_FOUND)
            );

            expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
        }
    );

    test('returns token-not-found without writing when the scoped token is missing', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.findById.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_TOKEN_NOT_FOUND));
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
    });

    test('returns token-not-found if the token disappears before the update', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.updateName.mockRejectedValueOnce(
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
                createAdminActionUpdateTokenByIdForApplicationByIdFixture();

            // ACT
            const actual = handler.execute({ ...command, [field]: 'invalid' });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);

            expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
        }
    );

    test('rejects an invalid name without mutating or persisting the token', async () => {
        // ARRANGE
        const { handler, token, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        const originalName = token.name;

        // ACT
        const actual = handler.execute({ ...command, name: '' });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);
        expect(token.name).toBe(originalName);
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
    });

    test('propagates application lookup failures without accessing tokens', async () => {
        // ARRANGE
        const { handler, applicationsRepository, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        const error = new Error('Application lookup failed');
        applicationsRepository.findByIdForUpdate.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
    });

    test('propagates token lookup failures without updating', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        const error = new Error('Token lookup failed');
        applicationTokensRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
    });

    test('propagates unexpected update failures', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionUpdateTokenByIdForApplicationByIdFixture();
        const error = new Error('Token update failed');
        applicationTokensRepository.updateName.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
