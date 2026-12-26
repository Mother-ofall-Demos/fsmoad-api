import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createAdminActionGetApplicationByIdFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { DomainError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { APPLICATION_NOT_FOUND } from '../../../responses/applications.responses.ts';

const applicationId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';

describe('AdminActionGetApplicationByIdHandler', () => {
    test.each(['active', 'suspended', 'deleted'] as const)(
        'returns a JSON-safe DTO for an existing %s application',
        async (status) => {
            // ARRANGE
            const { handler, applicationsRepository } =
                createAdminActionGetApplicationByIdFixture();
            applicationsRepository.findById.mockResolvedValue(
                createApplication({
                    id: applicationId,
                    name: 'Requested application',
                    status,
                    quotaBytes: 9_007_199_254_740_993n,
                    usedBytes: 1024n,
                    reservedBytes: 128n,
                    updatedAt: new Date('2026-11-12T12:00:00.000Z'),
                })
            );

            // ACT
            const actual = await handler.execute({ applicationId });

            // ASSERT
            expect(actual).toEqual(
                success({
                    id: applicationId,
                    name: 'Requested application',
                    status,
                    quotaBytes: '9007199254740993',
                    usedBytes: '1024',
                    reservedBytes: '128',
                    createdAt: '2026-11-07T10:00:00.000Z',
                    updatedAt: '2026-11-12T12:00:00.000Z',
                })
            );
        }
    );

    test('resolves an uppercase ID to the normalized application', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionGetApplicationByIdFixture();
        const application = createApplication({ id: applicationId });
        applicationsRepository.findById.mockImplementation(async (id) =>
            id.value === applicationId ? application : null
        );

        // ACT
        const result = await handler.execute({ applicationId: applicationId.toUpperCase() });

        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { id: applicationId } });
    });

    test('returns the expected failure when the application does not exist', async () => {
        // ARRANGE
        const { handler } = createAdminActionGetApplicationByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId });

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
    });

    test.each(['', 'not-a-uuid', 'c4a5d97b-7b50-46df-9889-c8f5fc17cc8'])(
        'rejects an invalid application ID before querying (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler } = createAdminActionGetApplicationByIdFixture();

            // ACT
            const actual = handler.execute({ applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
        }
    );

    test('propagates repository failures instead of returning an application-not-found result', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionGetApplicationByIdFixture();
        const error = new Error('Database unavailable');
        applicationsRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute({ applicationId });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
