import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createGetApplicationReservedStorageByIdFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

describe('GetApplicationReservedStorageByIdHandler', () => {
    test.each(['active', 'suspended', 'deleted'] as const)(
        'returns only exact reserved bytes for a %s application using its normalized ID',
        async (status) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createGetApplicationReservedStorageByIdFixture();
            applicationsRepository.findById.mockResolvedValue(
                createApplication({
                    id: applicationId,
                    status,
                    quotaBytes: 0n,
                    usedBytes: 2n,
                    reservedBytes: 9_007_199_254_740_993n,
                })
            );

            // ACT
            const actual = await handler.execute({ applicationId: applicationId.toUpperCase() });

            // ASSERT
            expect(actual).toEqual(success({ reservedBytes: '9007199254740993' }));
        }
    );

    test('returns zero reserved bytes for an existing application with used bytes only', async () => {
        // ARRANGE
        const { handler, applicationsRepository } =
            createGetApplicationReservedStorageByIdFixture();
        applicationsRepository.findById.mockResolvedValue(
            createApplication({ quotaBytes: 0n, usedBytes: 100n, reservedBytes: 0n })
        );

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(success({ reservedBytes: '0' }));
    });

    test('returns application-not-found for a missing application', async () => {
        // ARRANGE
        const { handler } = createGetApplicationReservedStorageByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test.each(['', 'not-a-uuid', 'c4a5d97b-7b50-46df-9889-c8f5fc17cc8'])(
        'rejects invalid IDs before querying (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler } = createGetApplicationReservedStorageByIdFixture();

            // ACT
            const actual = handler.execute({ applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test('propagates database failures without returning zero reservations or not-found', async () => {
        // ARRANGE
        const { handler, applicationsRepository } =
            createGetApplicationReservedStorageByIdFixture();
        const error = new Error('Database unavailable');
        applicationsRepository.findById.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ applicationId });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
