import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createGetApplicationStorageByIdFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

describe('GetApplicationStorageByIdHandler', () => {
    test.each(['active', 'suspended', 'deleted'] as const)(
        'returns exact storage counters for a %s application using its normalized ID',
        async (status) => {
            // ARRANGE
            const { handler, applicationsRepository } = createGetApplicationStorageByIdFixture();
            applicationsRepository.findById.mockResolvedValue(
                createApplication({
                    id: applicationId,
                    status,
                    quotaBytes: 9_223_372_036_854_775_807n,
                    usedBytes: 9_007_199_254_740_993n,
                    reservedBytes: 2n,
                })
            );

            // ACT
            const actual = await handler.execute({ applicationId: applicationId.toUpperCase() });

            // ASSERT
            expect(actual).toEqual(
                success({
                    totalQuotaBytes: '9223372036854775807',
                    usedBytes: '9007199254740993',
                    reservedBytes: '2',
                    sumedUsedBytes: '9007199254740995',
                })
            );
        }
    );

    test('returns zero counters for an existing application with no quota or usage', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createGetApplicationStorageByIdFixture();
        applicationsRepository.findById.mockResolvedValue(createApplication({ quotaBytes: 0n }));

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(
            success({
                totalQuotaBytes: '0',
                usedBytes: '0',
                reservedBytes: '0',
                sumedUsedBytes: '0',
            })
        );
    });

    test('returns application-not-found for a missing application', async () => {
        // ARRANGE
        const { handler } = createGetApplicationStorageByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test.each(['', 'not-a-uuid', 'c4a5d97b-7b50-46df-9889-c8f5fc17cc8'])(
        'rejects invalid IDs before querying (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler } = createGetApplicationStorageByIdFixture();

            // ACT
            const actual = handler.execute({ applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test('propagates database failures without returning zero counters or not-found', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createGetApplicationStorageByIdFixture();
        const error = new Error('Database unavailable');
        applicationsRepository.findById.mockRejectedValue(error);

        // ACT
        const actual = handler.execute({ applicationId });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
