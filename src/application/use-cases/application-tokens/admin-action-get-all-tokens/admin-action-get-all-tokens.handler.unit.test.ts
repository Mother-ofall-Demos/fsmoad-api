import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import { createAdminActionGetAllTokensFixture } from '../../../../../test/helpers/fixtures/application-tokens/handlers.helper.ts';
import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import { createPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';

describe('AdminActionGetAllTokensHandler', () => {
    test('returns an empty global collection with default pagination without scoped reads or writes', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } = createAdminActionGetAllTokensFixture();

        // ACT
        const actual = await handler.execute({ pagination: {} });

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

        expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
    });

    test('preserves repository order, pagination, and inactive token metadata across applications', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } = createAdminActionGetAllTokensFixture();
        const firstApplication = createApplication({
            status: 'deleted',
            usedBytes: 9_007_199_254_740_993n,
        });
        const secondApplication = createApplication({
            id: '8b376e46-c2fc-4f75-a224-5e11f8cf0101',
            status: 'suspended',
        });
        const first = createApplicationToken({
            applicationId: firstApplication.id.value,
            application: firstApplication,
            revokedAt: new Date('2026-11-10T10:00:00Z'),
        });
        const second = createApplicationToken({
            id: 'aa6249fe-e44a-4858-b218-292b95aa0b6b',
            applicationId: secondApplication.id.value,
            application: secondApplication,
            expiresAt: null,
        });
        const page = createPaginatedResult([second, first], 6, { page: 2, limit: 2 });
        applicationTokensRepository.getAllForAdmin.mockResolvedValueOnce(page);
        const pagination: PaginationInput = {
            page: 2,
            limit: 2,
            order: [{ field: 'createdAt', direction: 'DESC' }],
        };

        // ACT
        const result = await handler.execute({ pagination });

        // ASSERT
        expect(result).toEqual({
            data: [
                {
                    id: second.id.value,
                    application: toApplicationDTO(secondApplication),
                    name: 'Example token',
                    keyPrefix: '0123456789abcdef',
                    expiresAt: null,
                    revokedAt: null,
                    lastUsedAt: null,
                    createdAt: '2026-11-08T10:00:00.000Z',
                },
                {
                    id: first.id.value,
                    application: toApplicationDTO(firstApplication),
                    name: 'Example token',
                    keyPrefix: '0123456789abcdef',
                    expiresAt: '2026-12-08T10:00:00.000Z',
                    revokedAt: '2026-11-10T10:00:00.000Z',
                    lastUsedAt: null,
                    createdAt: '2026-11-08T10:00:00.000Z',
                },
            ],
            pagination: page.pagination,
        });

        expect(JSON.stringify(result)).not.toContain('applicationId');
        expect(JSON.stringify(result)).not.toContain('keyHash');
    });

    test.each<PaginationInput>([
        { page: 0 },
        { page: 1.5 },
        { limit: 101 },
        { page: Number.MAX_SAFE_INTEGER, limit: 100 },
        { order: [] },
        { order: [{ field: 'keyHash', direction: 'ASC' }] },
        { order: [{ field: 'application', direction: 'ASC' }] },
        { order: [{ field: 'applicationId', direction: 'ASC' }] },
        { order: [{ field: 'unknown', direction: 'ASC' }] },
        { order: [{ field: 'name;DROP TABLE application_tokens', direction: 'ASC' }] },
        {
            order: [
                { field: 'name', direction: 'ASC' },
                { field: 'name', direction: 'DESC' },
            ],
        },
    ])(
        'rejects invalid pagination or ordering before any global query (%o)',
        async (pagination) => {
            // ARRANGE
            const { handler } = createAdminActionGetAllTokensFixture();

            // ACT
            const actual = handler.execute({ pagination });

            // ASSERT
            await expect(actual).rejects.toThrow();
        }
    );

    test('propagates database failures', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } = createAdminActionGetAllTokensFixture();
        const error = new Error('Database unavailable');
        applicationTokensRepository.getAllForAdmin.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute({ pagination: {} });

        // ASSERT
        await expect(actual).rejects.toBe(error);
    });
});
