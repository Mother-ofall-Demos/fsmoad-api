import { randomUUID } from 'node:crypto';

import { QueryTypes, Transaction } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { toApplicationDTO } from '../../../../../src/application/dtos/application/application.dto.ts';
import { REQUESTED_QUOTA_EXCEEDED_AVAILABLE } from '../../../../../src/application/responses/applications.responses.ts';
import { APPLICATION_MAX_BYTES } from '../../../../../src/domain/constants/application.constants.ts';
import { failure, success } from '../../../../../src/domain/shared/result.shared.ts';
import { createBarrier } from '../../../../helpers/concurrency/barrier.helper.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import { waitForPostgresBlocker } from '../../../../helpers/database/wait-for-blocker.helper.ts';
import { createApplicationRecord } from '../../../../helpers/factories/application.helper.ts';

describe('application quota allocation in PostgreSQL', () => {
    test.for(['commit', 'rollback'] as const)(
        'serializes independent server connections through the owning transaction %s',
        async (outcome, context) => {
            // ARRANGE
            const { app: firstApp, createApp } = await createIntegrationApp(context, {
                environment: { STORAGE_QUOTA: '10' },
                // The transaction runner must override this real pool default for waiting readers.
                isolationLevel: Transaction.ISOLATION_LEVELS.REPEATABLE_READ,
            });
            const secondApp = await createApp();
            const { dbInstance, dbTransaction, applicationsRepository, applicationModel } =
                firstApp.diContainer.cradle;
            const ready = createBarrier();
            const finish = createBarrier();
            let blockingPid = 0;

            // ACT
            const first = dbTransaction.execute(async (dependencies) => {
                const result = await dependencies.adminActionCreateApplicationHandler.execute({
                    name: 'First',
                    status: 'active',
                    quotaBytes: 8n,
                });
                if (!result.ok) throw new Error(`Unexpected creation failure: ${result.reason}`);
                const [backend] = await dbInstance.query<{ pid: number; isolation: string }>(
                    "SELECT pg_backend_pid() AS pid, current_setting('transaction_isolation') AS isolation",
                    {
                        type: QueryTypes.SELECT,
                        transaction: dependencies.dbTransactionContext!.transaction,
                    }
                );
                expect(backend?.isolation).toBe('read committed');
                blockingPid = backend!.pid;
                ready.release();
                await finish.promise;
                return outcome === 'commit' ? result : failure('forced rollback');
            });
            await Promise.race([ready.promise, first]);
            const second = secondApp.diContainer.cradle.adminActionCreateApplicationHandler.execute(
                {
                    name: 'Second',
                    status: 'active',
                    quotaBytes: 8n,
                }
            );
            try {
                await waitForPostgresBlocker(dbInstance, blockingPid);
                expect(await applicationModel.count()).toBe(0);
            } finally {
                finish.release();
                // Drain both operations even when an assertion fails, before their pools are closed.
                await Promise.allSettled([first, second]);
            }

            // ASSERT
            const [firstResult, secondResult] = await Promise.all([first, second]);
            if (outcome === 'commit') {
                expect(secondResult).toEqual(failure(REQUESTED_QUOTA_EXCEEDED_AVAILABLE));
            } else {
                expect(firstResult).toEqual(failure('forced rollback'));
            }
            const winner = outcome === 'commit' ? firstResult : secondResult;
            if (!winner.ok) throw new Error(`Unexpected winner failure: ${winner.reason}`);
            const persisted = await applicationsRepository.getAll();
            expect(persisted.data.map((application) => toApplicationDTO(application))).toEqual([
                winner.value,
            ]);
        }
    );

    test.for([
        {
            name: 'retained, suspended, and live allocations',
            records: [
                { quotaBytes: '2', status: 'deleted' as const },
                { quotaBytes: '1', status: 'suspended' as const },
                { quotaBytes: '0', status: 'active' as const, usedBytes: '3', reservedBytes: '4' },
            ],
            expected: 10n,
        },
        {
            name: 'allocations beyond the PostgreSQL BIGINT range',
            records: [
                { quotaBytes: APPLICATION_MAX_BYTES.toString(), status: 'active' as const },
                { quotaBytes: APPLICATION_MAX_BYTES.toString(), status: 'active' as const },
            ],
            expected: APPLICATION_MAX_BYTES * 2n,
        },
    ])('aggregates exact $name', async ({ records, expected }, context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { applicationModel, dbTransaction } = app.diContainer.cradle;
        await applicationModel.bulkCreate(
            records.map((record) =>
                createApplicationRecord({
                    ...record,
                    id: randomUUID(),
                })
            )
        );

        // ACT
        const result = await dbTransaction.execute(
            async ({ storageLock, applicationsRepository }) => {
                await storageLock.acquire();
                return success(await applicationsRepository.getAllocatedQuotaBytes());
            }
        );

        // ASSERT
        expect(result).toEqual(success(expected));
    });
});
