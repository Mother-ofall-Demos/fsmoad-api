import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    applicationId,
    createAdminActionChangeApplicationQuotaByIdFixture,
    updatedAt,
} from '../../../../../test/helpers/fixtures/applications/handlers.helper.ts';
import { APPLICATION_MAX_BYTES } from '../../../../domain/constants/application.constants.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import {
    APPLICATION_NOT_FOUND,
    REQUESTED_QUOTA_EXCEEDED_AVAILABLE,
} from '../../../responses/applications.responses.ts';
import { REQUESTED_QUOTA_LESS_THAN_USED_AND_RESERVED } from './admin-action-change-application-quota-by-id.result.ts';

const command = { applicationId, newQuota: 70n };

describe('AdminActionChangeApplicationQuotaByIdHandler', () => {
    test.each(['active', 'suspended', 'deleted'] as const)(
        'replaces a %s application allocation and preserves its metadata and live accounting',
        async (status) => {
            // ARRANGE
            const { handler, dependencies, events } =
                createAdminActionChangeApplicationQuotaByIdFixture({ application: { status } });

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toEqual(
                success({
                    id: applicationId,
                    name: 'Example',
                    status,
                    quotaBytes: '70',
                    usedBytes: '10',
                    reservedBytes: '5',
                    createdAt: '2026-11-07T10:00:00.000Z',
                    updatedAt: '2026-11-14T10:00:00.000Z',
                })
            );
            expect(events).toEqual([
                'begin',
                'lock',
                'allocated',
                'capacity',
                'find',
                'update',
                'commit',
            ]);

            expect(dependencies.applicationsRepository.updateQuota).toHaveBeenCalledExactlyOnceWith(
                dependencies.application
            );
        }
    );

    test('changes the quota of an application addressed by an uppercase ID', async () => {
        // ARRANGE
        const { handler, dependencies } = createAdminActionChangeApplicationQuotaByIdFixture();
        dependencies.applicationsRepository.findByIdForUpdate.mockImplementation(async (id) =>
            id.value === applicationId ? dependencies.application : null
        );

        // ACT
        const result = await handler.execute({
            ...command,
            applicationId: applicationId.toUpperCase(),
        });

        // ASSERT
        expect(result).toMatchObject({ ok: true, value: { id: applicationId, quotaBytes: '70' } });
    });

    test('rolls back the expected failure when the application does not exist', async () => {
        // ARRANGE
        const { handler, dependencies, events } =
            createAdminActionChangeApplicationQuotaByIdFixture();
        dependencies.applicationsRepository.findByIdForUpdate.mockResolvedValueOnce(null);

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(events.at(-1)).toBe('rollback');
        expect(dependencies.applicationsRepository.updateQuota).not.toHaveBeenCalled();
    });

    test.each([
        { usedBytes: 10n, reservedBytes: 5n, newQuota: 9n },
        { usedBytes: 1n, reservedBytes: 7n, newQuota: 6n },
        { usedBytes: 10n, reservedBytes: 5n, newQuota: 14n },
    ])('rejects quotas below the combined charged bytes (%o)', async (fixture) => {
        // ARRANGE
        const { handler, dependencies, events } =
            createAdminActionChangeApplicationQuotaByIdFixture({ application: fixture });

        // ACT
        const actual = await handler.execute({ applicationId, newQuota: fixture.newQuota });

        // ASSERT
        expect(actual).toEqual(failure(REQUESTED_QUOTA_LESS_THAN_USED_AND_RESERVED));
        expect(dependencies.application.quotaBytes.value).toBe(40n);
        expect(dependencies.applicationsRepository.updateQuota).not.toHaveBeenCalled();

        expect(events.at(-1)).toBe('rollback');
    });

    test('accepts a quota exactly equal to used bytes plus reservations', async () => {
        // ARRANGE
        const { handler } = createAdminActionChangeApplicationQuotaByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId, newQuota: 15n });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { quotaBytes: '15', usedBytes: '10', reservedBytes: '5' },
        });
    });

    test('accepts a zero quota for an application with no charged bytes', async () => {
        // ARRANGE
        const { handler } = createAdminActionChangeApplicationQuotaByIdFixture({
            application: { usedBytes: 0n, reservedBytes: 0n },
        });

        // ACT
        const actual = await handler.execute({ applicationId, newQuota: 0n });

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { quotaBytes: '0' },
        });
    });

    test('rejects a quota one byte above capacity after reclaiming the old allocation', async () => {
        // ARRANGE
        const { handler, dependencies, events } =
            createAdminActionChangeApplicationQuotaByIdFixture();

        // ACT
        const actual = await handler.execute({ applicationId, newQuota: 71n });

        // ASSERT
        expect(actual).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
        expect(dependencies.application.quotaBytes.value).toBe(40n);
        expect(dependencies.applicationsRepository.updateQuota).not.toHaveBeenCalled();

        expect(events.at(-1)).toBe('rollback');
    });

    test.each([5n, 15n])(
        'reclaims the retained usage charge when the old quota is %s',
        async (quotaBytes) => {
            // ARRANGE
            const { handler } = createAdminActionChangeApplicationQuotaByIdFixture({
                allocatedBytes: 45n,
                application: { quotaBytes },
            });

            // ACT
            const actual = await handler.execute(command);

            // ASSERT
            expect(actual).toMatchObject({
                ok: true,
                value: { quotaBytes: '70', usedBytes: '10', reservedBytes: '5' },
            });
        }
    );

    test.each([140n, 141n])(
        'clamps remaining capacity to zero when total allocations are %s',
        async (allocatedBytes) => {
            // ARRANGE
            const { handler } = createAdminActionChangeApplicationQuotaByIdFixture({
                allocatedBytes,
                application: { usedBytes: 0n, reservedBytes: 0n },
            });

            // ACT
            const actual = await handler.execute({ applicationId, newQuota: 1n });

            // ASSERT
            expect(actual).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
            expect(await handler.execute({ applicationId, newQuota: 0n })).toMatchObject({
                ok: true,
                value: { quotaBytes: '0' },
            });
        }
    );

    test('uses total physical capacity without subtracting existing file usage twice', async () => {
        // ARRANGE
        const { handler, dependencies } = createAdminActionChangeApplicationQuotaByIdFixture();
        dependencies.diskSpaceService.getSpace.mockResolvedValue({
            usedBytes: 60n,
            availableBytes: 40n,
        });

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({ ok: true });
    });

    test.each([0n, 1n])(
        'compares large quota boundaries exactly with an excess of %s bytes',
        async (excess) => {
            // ARRANGE
            const oldQuota = 9_007_199_254_740_993n;
            const fittingQuota = oldQuota + 13n;
            const { handler } = createAdminActionChangeApplicationQuotaByIdFixture({
                maximumBytes: oldQuota + 20n,
                allocatedBytes: oldQuota + 7n,
                application: { quotaBytes: oldQuota },
            });

            // ACT
            const result = await handler.execute({
                applicationId,
                newQuota: fittingQuota + excess,
            });

            // ASSERT
            if (excess === 0n) {
                expect(result).toMatchObject({
                    ok: true,
                    value: { quotaBytes: fittingQuota.toString() },
                });
            } else {
                expect(result).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
            }
        }
    );

    test('returns the persisted application so its latest counters are reflected in the DTO', async () => {
        // ARRANGE
        const { handler, dependencies } = createAdminActionChangeApplicationQuotaByIdFixture();
        dependencies.applicationsRepository.updateQuota.mockResolvedValueOnce(
            createApplication({
                id: applicationId,
                quotaBytes: 70n,
                usedBytes: 20n,
                reservedBytes: 6n,
                updatedAt,
            })
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toMatchObject({
            ok: true,
            value: { quotaBytes: '70', usedBytes: '20', reservedBytes: '6' },
        });
    });

    test('rolls back the expected failure if the row disappears before the update', async () => {
        // ARRANGE
        const { handler, dependencies, events } =
            createAdminActionChangeApplicationQuotaByIdFixture();
        dependencies.applicationsRepository.updateQuota.mockRejectedValueOnce(
            new EntityNotFoundError('Application', applicationId)
        );

        // ACT
        const actual = await handler.execute(command);

        // ASSERT
        expect(actual).toEqual(failure(APPLICATION_NOT_FOUND));
        expect(events.at(-1)).toBe('rollback');
    });

    test.each(['', 'not-a-uuid'])(
        'rejects an invalid ID before opening a transaction (%j)',
        async (invalidId) => {
            // ARRANGE
            const { handler, events } = createAdminActionChangeApplicationQuotaByIdFixture();

            // ACT
            const actual = handler.execute({ ...command, applicationId: invalidId });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(events).toEqual([]);
        }
    );

    test.each([-1n, APPLICATION_MAX_BYTES + 1n])(
        'rejects an invalid quota before opening a transaction (%s)',
        async (newQuota) => {
            // ARRANGE
            const { handler, events } = createAdminActionChangeApplicationQuotaByIdFixture();

            // ACT
            const actual = handler.execute({ applicationId, newQuota });

            // ASSERT
            await expect(actual).rejects.toBeInstanceOf(DomainError);
            expect(events).toEqual([]);
        }
    );

    test.each(['lock', 'allocation', 'capacity', 'lookup', 'update'] as const)(
        'propagates %s errors through the transaction boundary',
        async (stage) => {
            // ARRANGE
            const { handler, dependencies, events } =
                createAdminActionChangeApplicationQuotaByIdFixture();
            const error = new Error('Unexpected failure');
            const operations = {
                lock: dependencies.storageLock.acquire,
                allocation: dependencies.applicationsRepository.getAllocatedQuotaBytes,
                capacity: dependencies.diskSpaceService.getSpace,
                lookup: dependencies.applicationsRepository.findByIdForUpdate,
                update: dependencies.applicationsRepository.updateQuota,
            };
            operations[stage].mockRejectedValueOnce(error);

            // ACT
            const actual = handler.execute(command);

            // ASSERT
            await expect(actual).rejects.toBe(error);
            expect(events.at(-1)).toBe('rollback');
        }
    );

    test('propagates clock failures without persisting the quota', async () => {
        // ARRANGE
        const { handler, dependencies, events } =
            createAdminActionChangeApplicationQuotaByIdFixture();
        const error = new Error('Clock unavailable');
        dependencies.utcDateService.now.mockImplementationOnce(() => {
            throw error;
        });

        // ACT
        const actual = handler.execute(command);

        // ASSERT
        await expect(actual).rejects.toBe(error);
        expect(dependencies.applicationsRepository.updateQuota).not.toHaveBeenCalled();
        expect(events.at(-1)).toBe('rollback');
    });
});
