import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createGetApplicationQuotaStorageByIdFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

describe('GetApplicationQuotaStorageByIdHandler', () => {
    test.each(['active', 'suspended', 'deleted'] as const)(
        'returns only exact assigned quota for a %s application using its normalized ID',
        async (status) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createGetApplicationQuotaStorageByIdFixture();
            applicationsRepository.findById.mockResolvedValue(
                createApplication({
                    id: applicationId,
                    status,
                    quotaBytes: 9_223_372_036_854_775_807n,
                    usedBytes: 2n,
                    reservedBytes: 3n,
                })
            );

            // ACT
            const actual = await handler.execute({ applicationId: applicationId.toUpperCase() });

            // ASSERT
            expect(actual).toEqual(success({ quotaBytes: '9223372036854775807' }));
        }
    );

    test('returns zero assigned quota even when the application has usage and reservations', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createGetApplicationQuotaStorageByIdFixture();
        applicationsRepository.findById.mockResolvedValue(
            createApplication({ quotaBytes: 0n, usedBytes: 100n, reservedBytes: 50n })
        );

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(success({ quotaBytes: '0' }));
    });

    test('returns application-not-found for a missing application', async () => {
        // ARRANGE
        const { handler } = createGetApplicationQuotaStorageByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test.each(['', 'not-a-uuid', 'c4a5d97b-7b50-46df-9889-c8f5fc17cc8'])(
        'rejects invalid IDs before querying (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler } = createGetApplicationQuotaStorageByIdFixture();

            // ACT
            const actual = handler.execute({ applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test('propagates database failures without returning zero quota or not-found', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createGetApplicationQuotaStorageByIdFixture();
        const error = new Error('Database unavailable');
        applicationsRepository.findById.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ applicationId });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
