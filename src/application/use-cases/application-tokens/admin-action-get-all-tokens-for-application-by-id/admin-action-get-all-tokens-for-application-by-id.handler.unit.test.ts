import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createApplicationToken } from '../../../../../test/helpers/factories/application-token.helper.ts';
import {
    applicationId,
    createAdminActionGetAllTokensForApplicationByIdFixture,
} from '../../../../../test/helpers/fixtures/application-tokens/handlers.helper.ts';
import type { PaginationInput } from '../../../../domain/schemas/pagination.schema.ts';
import { createPaginatedResult } from '../../../../domain/shared/pagination.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { toApplicationDTO } from '../../../dtos/application/application.dto.ts';
import {
    APPLICATION_NOT_FOUND,
    APPLICATION_SUSPENDED,
} from '../../../responses/applications.responses.ts';

const command = { applicationId, pagination: {} };

describe('AdminActionGetAllTokensForApplicationByIdHandler', () => {
    test('reads the application without locking and returns default pagination for an empty collection without writes', async () => {
        // ARRANGE
        const { handler, applicationsRepository, applicationTokensRepository, events, page } =
            createAdminActionGetAllTokensForApplicationByIdFixture();

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(success(page));
        expect(events).toEqual(['find', 'list']);

        expect(applicationTokensRepository.insert).not.toHaveBeenCalled();
        expect(applicationTokensRepository.updateName).not.toHaveBeenCalled();
        expect(applicationTokensRepository.revoke).not.toHaveBeenCalled();
        expect(applicationTokensRepository.delete).not.toHaveBeenCalled();
        expect(applicationsRepository.updateName).not.toHaveBeenCalled();
        expect(applicationsRepository.updateStatus).not.toHaveBeenCalled();
        expect(applicationsRepository.updateQuota).not.toHaveBeenCalled();
        expect(applicationsRepository.delete).not.toHaveBeenCalled();
    });

    test('forwards normalized ownership, pagination and order, preserving metadata and repository order in public DTOs', async () => {
        // ARRANGE
        const first = createApplicationToken({ expiresAt: null });
        const second = createApplicationToken({
            id: 'aa6249fe-e44a-4858-b218-292b95aa0b6b',
            name: 'Revoked token',
            revokedAt: new Date('2026-11-10T10:00:00Z'),
            lastUsedAt: new Date('2026-11-09T10:00:00Z'),
        });
        const { handler, application, applicationTokensRepository } =
            createAdminActionGetAllTokensForApplicationByIdFixture();
        const pagination: PaginationInput = {
            page: 3,
            limit: 2,
            order: [
                { field: 'createdAt', direction: 'DESC' },
                { field: 'id', direction: 'ASC' },
            ],
        };
        const page = createPaginatedResult([second, first], 18, { page: 3, limit: 2 });
        applicationTokensRepository.getAll.mockResolvedValueOnce(page);

        // ACT
        const result = await handler.execute({
            applicationId: applicationId.toUpperCase(),
            pagination,
        });

        // ASSERT
        expect(result).toEqual(
            success({
                data: [
                    {
                        id: second.id.value,
                        application: toApplicationDTO(application),
                        name: 'Revoked token',
                        keyPrefix: '0123456789abcdef',
                        expiresAt: '2026-12-08T10:00:00.000Z',
                        revokedAt: '2026-11-10T10:00:00.000Z',
                        lastUsedAt: '2026-11-09T10:00:00.000Z',
                        createdAt: '2026-11-08T10:00:00.000Z',
                    },
                    {
                        id: first.id.value,
                        application: toApplicationDTO(application),
                        name: 'Example token',
                        keyPrefix: '0123456789abcdef',
                        expiresAt: null,
                        revokedAt: null,
                        lastUsedAt: null,
                        createdAt: '2026-11-08T10:00:00.000Z',
                    },
                ],
                pagination: {
                    page: 3,
                    limit: 2,
                    totalPages: 9,
                    totalRecords: 18,
                    hasNext: true,
                    hasPrevious: true,
                },
            })
        );

        expect(page.data).toEqual([second, first]);
    });

    test('preserves an empty page beyond the end of a nonempty collection', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository } =
            createAdminActionGetAllTokensForApplicationByIdFixture();
        const page = createPaginatedResult([], 1, { page: 4, limit: 2 });
        applicationTokensRepository.getAll.mockResolvedValueOnce(page);

        // ACT
        const actual = await handler.execute({ applicationId, pagination: { page: 4, limit: 2 } });

        // ASSERT
        expect(actual).toEqual(success(page));
    });

    test.each(['missing', 'deleted', 'suspended'] as const)(
        'rejects a %s application without querying token metadata',
        async (state) => {
            // ARRANGE
            const { handler, applicationsRepository, events } =
                createAdminActionGetAllTokensForApplicationByIdFixture();
            applicationsRepository.findById.mockResolvedValueOnce(
                state === 'missing' ? null : createApplication({ id: applicationId, status: state })
            );

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                failure(state === 'suspended' ? APPLICATION_SUSPENDED : APPLICATION_NOT_FOUND)
            );

            expect(events).toEqual([]);
        }
    );

    test.each(['', 'not-a-uuid'])(
        'rejects an invalid application ID before querying (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler, events } = createAdminActionGetAllTokensForApplicationByIdFixture();
            // ACT
            const actual = handler.execute({ ...command, applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toThrow('Invalid ID');
            expect(events).toEqual([]);
        }
    );

    test.each<PaginationInput>([
        { page: 0 },
        { page: 1.5 },
        { limit: 0 },
        { limit: 101 },
        { page: Number.MAX_SAFE_INTEGER, limit: 100 },
        { order: [] },
        { order: [{ field: 'keyHash', direction: 'ASC' }] },
        { order: [{ field: 'application', direction: 'ASC' }] },
        { order: [{ field: 'applicationId', direction: 'ASC' }] },
        { order: [{ field: 'name; DROP TABLE application_tokens', direction: 'ASC' }] },
        {
            order: [
                { field: 'name', direction: 'ASC' },
                { field: 'name', direction: 'DESC' },
            ],
        },
    ])(
        'rejects invalid pagination or private ordering before querying (%o)',
        async (pagination) => {
            // ARRANGE
            const { handler, events } = createAdminActionGetAllTokensForApplicationByIdFixture();
            // ACT
            const actual = handler.execute({ applicationId, pagination });

            // ASSERT
            await expect(actual).rejects.toThrow();
            expect(events).toEqual([]);
        }
    );

    test('snapshots pagination so caller mutations during application lookup cannot change the token query', async () => {
        // ARRANGE
        const { handler, applicationsRepository, applicationTokensRepository } =
            createAdminActionGetAllTokensForApplicationByIdFixture();
        const pagination: PaginationInput = {
            page: 2,
            limit: 1,
            order: [{ field: 'name', direction: 'DESC' }],
        };
        applicationsRepository.findById.mockImplementationOnce(async () => {
            pagination.page = 99;
            pagination.limit = 100;
            pagination.order![0]!.field = 'keyHash';
            return createApplication({ id: applicationId });
        });

        applicationTokensRepository.getAll.mockImplementation(async (_owner, page) =>
            createPaginatedResult([], 0, { page: page?.page ?? 1, limit: page?.limit ?? 20 })
        );

        // ACT
        const result = await handler.execute({ applicationId, pagination });

        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { pagination: { page: 2, limit: 1 } } });
    });

    test('propagates application lookup failures without listing tokens', async () => {
        // ARRANGE
        const { handler, applicationsRepository, events } =
            createAdminActionGetAllTokensForApplicationByIdFixture();
        const error = new Error('Application lookup failed');
        applicationsRepository.findById.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(events).toEqual([]);
    });

    test('propagates token repository failures', async () => {
        // ARRANGE
        const { handler, applicationTokensRepository, events } =
            createAdminActionGetAllTokensForApplicationByIdFixture();
        const error = new Error('Token listing failed');
        applicationTokensRepository.getAll.mockRejectedValueOnce(error);

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(events).toEqual(['find']);
    });

    test('propagates invalid stored metadata', async () => {
        // ARRANGE
        const { handler, events } = createAdminActionGetAllTokensForApplicationByIdFixture([
            createApplicationToken({ createdAt: new Date('invalid') }),
        ]);
        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(RangeError);
        expect(events).toEqual(['find', 'list']);
    });
});
