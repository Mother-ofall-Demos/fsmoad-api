import { QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { success } from '../../../../../src/domain/shared/result.shared.ts';
import { Status } from '../../../../../src/domain/value-objects/application/status.vo.ts';
import { createBarrier } from '../../../../helpers/concurrency/barrier.helper.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';
import { waitForPostgresBlocker } from '../../../../helpers/database/wait-for-blocker.helper.ts';
import { createApplication } from '../../../../helpers/factories/application.helper.ts';
import { TEST_ADMIN_HEADERS } from '../../../../helpers/http/app.helper.ts';
import { useIntegrationFixture } from '../../../../helpers/shared/integration-fixture.helper.ts';

describe('application token creation transactions', () => {
    const integrationFixture = useIntegrationFixture(createIntegrationApp);

    test.each([
        { status: 'suspended', statusCode: 403 },
        { status: 'deleted', statusCode: 404 },
    ] as const)(
        'waits for a concurrent $status update to commit before checking eligibility',
        async ({ status, statusCode }) => {
            // ARRANGE
            const { app } = integrationFixture();
            const dependencies = app.diContainer.cradle;
            const application =
                await dependencies.applicationsRepository.insert(createApplication());
            const locked = createBarrier();
            const commit = createBarrier();
            let writerPid = 0;
            // ACT
            const writer = dependencies.dbTransaction.execute(async (transactionDependencies) => {
                const { applicationsRepository, dbInstance, dbTransactionContext } =
                    transactionDependencies;
                const parent = await applicationsRepository.findByIdForUpdate(application.id);
                expect(parent).not.toBeNull();
                parent!.updateStatus({ status: Status.from(status) }, transactionDependencies);
                await applicationsRepository.updateStatus(parent!);
                const [connection] = await dbInstance.query<{ pid: number }>(
                    'SELECT pg_backend_pid() AS pid',
                    {
                        transaction: dbTransactionContext!.transaction,
                        type: QueryTypes.SELECT,
                    }
                );
                writerPid = connection!.pid;
                locked.release();
                await commit.promise;
                return success(null);
            });

            // ASSERT
            try {
                await Promise.race([locked.promise, writer]);
                // Start the real HTTP request on another pool connection while the update is uncommitted.
                const request = app
                    .inject({
                        method: 'POST',
                        url: `/v1/admin/applications/${application.id.value}/tokens`,
                        headers: TEST_ADMIN_HEADERS,
                        payload: { name: 'Concurrent token' },
                    })
                    .then((response) => response);
                try {
                    await waitForPostgresBlocker(dependencies.dbInstance, writerPid);
                } finally {
                    commit.release();
                    await writer;
                    await request;
                }
                const response = await request;
                expect(response.statusCode).toBe(statusCode);
                expect(response.json()).not.toHaveProperty('token');
                expect(await dependencies.applicationTokenModel.count()).toBe(0);
                const stored = await dependencies.applicationsRepository.findById(application.id);
                expect(stored?.status.value).toBe(status);
            } finally {
                commit.release();
                await writer;
            }
        }
    );

    test('joins an outer transaction so a later failure rolls back the token insert', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const dependencies = app.diContainer.cradle;
        const application = await dependencies.applicationsRepository.insert(createApplication());
        const error = new Error('Later operation failed');
        // ACT
        const actual = dependencies.dbTransaction.execute(async (transactionDependencies) => {
            const result =
                await transactionDependencies.adminActionCreateTokenForApplicationByIdHandler.execute(
                    {
                        applicationId: application.id.value,
                        token: { name: 'Rolled back token' },
                    }
                );
            expect(result.ok).toBe(true);
            expect(
                await transactionDependencies.applicationTokenModel.count({
                    transaction: transactionDependencies.dbTransactionContext!.transaction,
                })
            ).toBe(1);
            throw error;
        });

        // ASSERT
        await expect(actual).rejects.toBe(error);

        expect(await dependencies.applicationTokenModel.count()).toBe(0);
        const stored = await dependencies.applicationsRepository.findById(application.id);
        expect(stored?.status.value).toBe('active');
    });
});
