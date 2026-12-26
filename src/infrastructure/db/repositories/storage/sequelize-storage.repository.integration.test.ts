import { randomUUID } from 'node:crypto';

import { describe, expect, test } from 'vitest';

import { createIntegrationApp } from '../../../../../test/helpers/database/integration-app.helper.ts';
import { createApplicationRecord } from '../../../../../test/helpers/factories/application.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { APPLICATION_MAX_BYTES } from '../../../../domain/constants/application.constants.ts';
import { failure } from '../../../../domain/shared/result.shared.ts';

describe('storage totals in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(createIntegrationApp);

    test('returns bigint zeros for an empty applications table', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const repository = app.diContainer.cradle.storageRepository;

        // ACT
        const actual = await repository.getTotalQuotaBytes();

        // ASSERT
        expect(actual).toBe(0n);
        expect(await repository.getTotalUsedQuotaBytes()).toBe(0n);
        expect(await repository.getTotalReservedBytes()).toBe(0n);
        expect(await repository.getTotalBytes()).toEqual({ quota: 0n, used: 0n, reserved: 0n });
    });

    test('sums raw counters across every status even when totals exceed the signed BIGINT range', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const { applicationModel, storageRepository } = app.diContainer.cradle;
        const maximum = APPLICATION_MAX_BYTES;
        await applicationModel.bulkCreate([
            createApplicationRecord({
                id: randomUUID(),
                status: 'active',
                quotaBytes: maximum.toString(),
                usedBytes: (maximum - 1n).toString(),
                reservedBytes: '1',
            }),
            createApplicationRecord({
                id: randomUUID(),
                status: 'suspended',
                quotaBytes: '0',
                usedBytes: '1',
                reservedBytes: (maximum - 1n).toString(),
            }),
            createApplicationRecord({
                id: randomUUID(),
                status: 'deleted',
                quotaBytes: maximum.toString(),
                usedBytes: (maximum - 2n).toString(),
                reservedBytes: '2',
            }),
        ]);

        const expected = { quota: maximum * 2n, used: maximum * 2n - 2n, reserved: maximum + 2n };
        // ACT
        const actual = await storageRepository.getTotalQuotaBytes();

        // ASSERT
        expect(actual).toBe(expected.quota);
        expect(await storageRepository.getTotalUsedQuotaBytes()).toBe(expected.used);
        expect(await storageRepository.getTotalReservedBytes()).toBe(expected.reserved);
        expect(await storageRepository.getTotalBytes()).toEqual(expected);
    });

    test('uses a fresh scoped repository to observe uncommitted changes and respects rollback', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const { dbTransaction, storageRepository } = app.diContainer.cradle;

        // ACT
        const result = await dbTransaction.execute(async (dependencies) => {
            expect(dependencies.storageRepository).not.toBe(storageRepository);
            expect(dependencies.storageRepository).toBe(dependencies.storageRepository);
            await dependencies.applicationModel.create(
                createApplicationRecord({ quotaBytes: '30', usedBytes: '10', reservedBytes: '5' }),
                { transaction: dependencies.dbTransactionContext?.transaction }
            );

            expect(await dependencies.storageRepository.getTotalQuotaBytes()).toBe(30n);
            expect(await dependencies.storageRepository.getTotalUsedQuotaBytes()).toBe(10n);
            expect(await dependencies.storageRepository.getTotalReservedBytes()).toBe(5n);
            expect(await dependencies.storageRepository.getTotalBytes()).toEqual({
                quota: 30n,
                used: 10n,
                reserved: 5n,
            });
            expect(await storageRepository.getTotalBytes()).toEqual({
                quota: 0n,
                used: 0n,
                reserved: 0n,
            });
            return failure('rollback');
        });

        // ASSERT
        expect(result).toEqual(failure('rollback'));
        expect(await storageRepository.getTotalBytes()).toEqual({
            quota: 0n,
            used: 0n,
            reserved: 0n,
        });
    });
});
