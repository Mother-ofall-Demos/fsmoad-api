import { describe, expect, test } from 'vitest';

import { createAdminActionDeleteApplicationByIdFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id } from '../../../../domain/value-objects/application/id.vo.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

describe('AdminActionDeleteApplicationByIdHandler', () => {
    test('delegates to the repository soft-delete operation and returns success', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionDeleteApplicationByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(applicationsRepository.delete).toHaveBeenCalledExactlyOnceWith(
            Id.from(applicationId)
        );

        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
        expect(applicationsRepository.updateStatus).not.toHaveBeenCalled();
        expect(applicationsRepository.updateQuota).not.toHaveBeenCalled();
    });

    test('normalizes an uppercase application ID before deleting', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionDeleteApplicationByIdFixture();

        // ACT
        await handler.execute({ applicationId: applicationId.toUpperCase() });

        // ASSERT
        expect(applicationsRepository.delete).toHaveBeenCalledExactlyOnceWith(
            Id.from(applicationId)
        );
    });

    test('preserves the repository idempotency contract on repeated requests', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionDeleteApplicationByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(success(null));
        expect(await handler.execute({ applicationId })).toEqual(success(null));
        expect(applicationsRepository.delete).toHaveBeenCalledTimes(2);
    });

    test('returns the expected failure for a missing application', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionDeleteApplicationByIdFixture();
        applicationsRepository.delete.mockRejectedValueOnce(
            new EntityNotFoundError('Application', applicationId)
        );

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(applicationsRepository.delete).toHaveBeenCalledExactlyOnceWith(
            Id.from(applicationId)
        );
    });

    test.each(['', 'not-a-uuid'])(
        'rejects an invalid application ID before accessing persistence (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createAdminActionDeleteApplicationByIdFixture();

            // ACT
            const actual = handler.execute({ applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(applicationsRepository.delete).not.toHaveBeenCalled();
        }
    );

    test.each([new Error('Database unavailable'), new DomainError('Unexpected domain failure')])(
        'propagates unexpected failures instead of returning application-not-found (%s)',
        async (error) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createAdminActionDeleteApplicationByIdFixture();
            applicationsRepository.delete.mockRejectedValueOnce(error);

            // ACT
            const actual = handler.execute({ applicationId });

            // ASSERT
            await expect(actual).rejects.toBe(error);
        }
    );
});
