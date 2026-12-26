import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createAdminActionGetAllApplicationsFixture } from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';

describe('AdminActionGetAllApplicationsHandler', () => {
    test('defaults to active applications and returns empty pagination when none match', async () => {
        // ARRANGE
        const { handler } = createAdminActionGetAllApplicationsFixture();

        // ACT
        const actual = await handler.execute({ pagination: {}, filters: {} });

        // ASSERT
        expect(actual).toEqual({
            data: [],
            pagination: {
                page: 1,
                limit: 20,
                totalPages: 0,
                totalRecords: 0,
                hasNext: false,
                hasPrevious: false,
            },
        });
    });

    test.each(['active', 'suspended', 'deleted'] as const)(
        'converts the explicit %s status filter to a domain value object',
        async (status) => {
            // ARRANGE
            const { handler } = createAdminActionGetAllApplicationsFixture(
                ['active', 'suspended', 'deleted'].map((status) =>
                    createApplication({ status: status as 'active' | 'suspended' | 'deleted' })
                )
            );

            // ACT
            const result = await handler.execute({ pagination: {}, filters: { status } });

            // ASSERT
            expect(result.data.map((application) => application.status)).toEqual([status]);
        }
    );

    test('returns every status when the wildcard requests all statuses', async () => {
        // ARRANGE
        const { handler } = createAdminActionGetAllApplicationsFixture(
            ['active', 'suspended', 'deleted'].map((status) =>
                createApplication({ status: status as 'active' | 'suspended' | 'deleted' })
            )
        );

        // ACT
        const result = await handler.execute({ pagination: {}, filters: { status: '*' } });

        // ASSERT
        expect(result.data.map((application) => application.status)).toEqual([
            'active',
            'suspended',
            'deleted',
        ]);
    });

    test('preserves the requested page and limit in the returned metadata', async () => {
        // ARRANGE
        const { handler } = createAdminActionGetAllApplicationsFixture();
        const pagination: PaginationInput = {
            page: 3,
            limit: 2,
            order: [
                { field: 'createdAt', direction: 'DESC' },
                { field: 'id', direction: 'ASC' },
            ],
        };

        // ACT
        const result = await handler.execute({ pagination, filters: { status: 'suspended' } });

        // ASSERT
        expect(result.pagination).toMatchObject({ page: 3, limit: 2 });
    });

    test('returns JSON-safe DTOs in repository order with pagination metadata', async () => {
        // ARRANGE
        const firstId = 'c4a5d97b-7b50-46df-9889-c8f5fc17cc88';
        const secondId = '8b376e46-c2fc-4f75-a224-5e11f8cf0101';
        const properties = {
            quotaBytes: 9_007_199_254_740_993n,
            usedBytes: 1024n,
            reservedBytes: 128n,
            updatedAt: new Date('2026-11-12T12:00:00.000Z'),
        };
        const { handler } = createAdminActionGetAllApplicationsFixture([
            createApplication({ ...properties, id: secondId, name: 'Second application' }),
            createApplication({ ...properties, id: firstId, name: 'First application' }),
        ]);

        // ACT
        const result = await handler.execute({ pagination: {}, filters: {} });

        const expectedFields = {
            status: 'active',
            quotaBytes: '9007199254740993',
            usedBytes: '1024',
            reservedBytes: '128',
            createdAt: '2026-11-07T10:00:00.000Z',
            updatedAt: '2026-11-12T12:00:00.000Z',
        };
        // ASSERT
        expect(result).toEqual({
            data: [
                { ...expectedFields, id: secondId, name: 'Second application' },
                { ...expectedFields, id: firstId, name: 'First application' },
            ],
            pagination: {
                page: 1,
                limit: 20,
                totalPages: 1,
                totalRecords: 2,
                hasNext: false,
                hasPrevious: false,
            },
        });
    });

    test('propagates repository failures to the caller', async () => {
        // ARRANGE
        const { handler, applicationsRepository } = createAdminActionGetAllApplicationsFixture();
        const error = new Error('Database unavailable');
        applicationsRepository.getAll.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute({ pagination: {}, filters: {} });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
