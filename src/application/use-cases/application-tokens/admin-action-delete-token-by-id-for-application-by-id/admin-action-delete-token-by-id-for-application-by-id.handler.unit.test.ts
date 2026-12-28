import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    applicationId,
    createAdminActionDeleteTokenByIdForApplicationByIdFixture,
} from '../../../../../test/helpers/fixtures/application-tokens/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { APPLICATION_TOKEN_NOT_FOUND } from '../../../responses/application-tokens.responses.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

const tokenId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
const command = { applicationId, tokenId };

describe('AdminActionDeleteTokenByIdForApplicationByIdHandler', () => {
    test('normalizes both IDs and delegates to the scoped physical delete operation', async () => {
        // ARRANGE
        const { handler, applicationsRepository, applicationTokensRepository } =
            createAdminActionDeleteTokenByIdForApplicationByIdFixture();

        // ACT
        const actual = await handler.execute({
            applicationId: applicationId.toUpperCase(),
            tokenId: tokenId.toUpperCase(),
        });

        // ASSERT
        expect(actual).toEqual(success(null));

        expect(applicationTokensRepository.delete).toHaveBeenCalledExactlyOnceWith(
            Id.from(applicationId),
            Id.from(tokenId)
        );
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        expect(applicationsRepository.delete).not.toHaveBeenCalled();
        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
        expect(applicationsRepository.updateStatus).not.toHaveBeenCalled();
        expect(applicationsRepository.updateQuota).not.toHaveBeenCalled();
    });

    test.each(['missing', 'deleted', 'suspended'] as const)(
        'rejects a %s application before deleting any token',
        async (state) => {
            // ARRANGE
            const { handler, applicationsRepository, applicationTokensRepository } =
                createAdminActionDeleteTokenByIdForApplicationByIdFixture();
            applicationsRepository.findById.mockResolvedValueOnce(
                state === 'missing' ? null : createApplication({ id: applicationId, status: state })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(state === 'suspended' ? APPLICATION_SUSPENDED : APPLICATION_NOT_FOUND)
            );
            expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
        }
    );

    test('returns token-not-found when no token is deleted within the application scope', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionDeleteTokenByIdForApplicationByIdFixture();
        applicationTokensRepository.delete.mockRejectedValueOnce(
            new EntityNotFoundError('ApplicationToken', tokenId)
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_TOKEN_NOT_FOUND));
    });

    test.each(
        (['applicationId', 'tokenId'] as const).flatMap((field) =>
            ['', 'not-a-uuid'].map((value) => ({ field, value }))
        )
    )('rejects invalid $field before accessing persistence ($value)', async ({ field, value }) => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionDeleteTokenByIdForApplicationByIdFixture();

        // ACT
        const actual = handler.execute({ ...command, [field]: value });

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(DomainError);

        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
    });

    test('propagates application lookup failures without deleting a token', async () => {
        // ARRANGE
        const { handler, applicationsRepository, applicationTokensRepository } =
            createAdminActionDeleteTokenByIdForApplicationByIdFixture();
        const error = new Error('Application lookup failed');
        applicationsRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
    });

    test.each([new Error('Database unavailable'), new DomainError('Unexpected domain failure')])(
        'propagates unexpected deletion failures (%s)',
        async (error) => {
            // ARRANGE
            const { handler, applicationTokensRepository } =
                createAdminActionDeleteTokenByIdForApplicationByIdFixture();
            applicationTokensRepository.delete.mockRejectedValueOnce(error);

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
        }
    );
});
