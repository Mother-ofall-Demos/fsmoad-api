import { randomUUID } from 'node:crypto';

import { ForeignKeyConstraintError } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { createBarrier } from '../../../../test/helpers/concurrency/barrier.helper.ts';
import { createIntegrationApp } from '../../../../test/helpers/database/integration-app.helper.ts';
import { createApplication } from '../../../../test/helpers/factories/application.helper.ts';
import { ApplicationAlreadyExistsError } from '../../../domain/errors/application.errors.ts';
import { failure, success } from '../../../domain/shared/result.shared.ts';

describe('SequelizeDbTransaction with PostgreSQL', () => {
    test('commits outer and nested writes together and hides uncommitted rows from other connections', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { dbTransaction, applicationsRepository } = app.diContainer.cradle;
        const outer = createApplication({ id: randomUUID(), name: 'Outer' });
        const inner = createApplication({ id: randomUUID(), name: 'Inner' });

        // ACT
        const result = await dbTransaction.execute(async (dependencies) => {
            await dependencies.applicationsRepository.insert(outer);
            await dependencies.dbTransaction.execute(async (nested) => {
                expect(await nested.applicationsRepository.findById(outer.id)).toEqual(outer);
                await nested.applicationsRepository.insert(inner);
                return success(null);
            });
            expect(await applicationsRepository.findById(outer.id)).toBeNull();
            expect(await applicationsRepository.findById(inner.id)).toBeNull();
            return success('committed');
        });

        // ASSERT
        expect({
            result,
            outer: await applicationsRepository.findById(outer.id),
            inner: await applicationsRepository.findById(inner.id),
        }).toEqual({ result: success('committed'), outer, inner });
    });

    test('rolls back persisted work when the callback returns a failure result', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { dbTransaction, applicationsRepository } = app.diContainer.cradle;
        const retained = await applicationsRepository.insert(
            createApplication({ id: randomUUID() })
        );
        const pending = createApplication({ id: randomUUID() });

        // ACT
        const result = await dbTransaction.execute(async (dependencies) => {
            await dependencies.applicationsRepository.insert(pending);
            return failure('denied');
        });

        // ASSERT
        expect({
            result,
            pending: await applicationsRepository.findById(pending.id),
            retained: await applicationsRepository.findById(retained.id),
        }).toEqual({ result: failure('denied'), pending: null, retained });
    });

    test('rolls back earlier writes after a real uniqueness violation', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { dbTransaction, applicationsRepository } = app.diContainer.cradle;
        const existing = await applicationsRepository.insert(
            createApplication({ id: randomUUID() })
        );
        const pending = createApplication({ id: randomUUID() });

        // ACT
        const operation = dbTransaction.execute(async (dependencies) => {
            await dependencies.applicationsRepository.insert(pending);
            await dependencies.applicationsRepository.insert(existing);
            return success(null);
        });

        // ASSERT
        await expect(operation).rejects.toBeInstanceOf(ApplicationAlreadyExistsError);
        expect({
            pending: await applicationsRepository.findById(pending.id),
            existing: await applicationsRepository.findById(existing.id),
        }).toEqual({ pending: null, existing });
    });

    test.for(['failure result', 'caught database error'] as const)(
        'cannot commit an outer success after an ignored nested %s',
        async (scenario, context) => {
            // ARRANGE
            const { app } = await createIntegrationApp(context);
            const { dbTransaction, applicationsRepository } = app.diContainer.cradle;
            const retained = await applicationsRepository.insert(
                createApplication({ id: randomUUID() })
            );
            const outer = createApplication({ id: randomUUID() });
            const inner = createApplication({ id: randomUUID() });

            // ACT
            const operation = dbTransaction.execute(async (dependencies) => {
                await dependencies.applicationsRepository.insert(outer);
                try {
                    await dependencies.dbTransaction.execute(async (nested) => {
                        await nested.applicationsRepository.insert(inner);
                        if (scenario === 'caught database error') {
                            await nested.applicationsRepository.insert(retained);
                        }
                        return failure('nested failure');
                    });
                } catch {
                    // The surrounding success must not commit an aborted nested operation.
                }
                return success(null);
            });

            // ASSERT
            await (scenario === 'failure result'
                ? expect(operation).rejects.toThrow('nested database operation')
                : expect(operation).rejects.toBeInstanceOf(ApplicationAlreadyExistsError));
            expect({
                outer: await applicationsRepository.findById(outer.id),
                inner: await applicationsRepository.findById(inner.id),
                retained: await applicationsRepository.findById(retained.id),
            }).toEqual({ outer: null, inner: null, retained });
        }
    );

    test('propagates a deferred constraint failure at commit and rolls back all writes', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { dbInstance, dbTransaction, applicationsRepository } = app.diContainer.cradle;
        await dbInstance.query(`CREATE TABLE transaction_commit_checks (
            id uuid PRIMARY KEY,
            "applicationId" uuid REFERENCES applications(id) DEFERRABLE INITIALLY DEFERRED
        )`);
        const pending = createApplication({ id: randomUUID() });

        // ACT
        const operation = dbTransaction.execute(async (dependencies) => {
            await dependencies.applicationsRepository.insert(pending);
            await dbInstance.query(
                'INSERT INTO transaction_commit_checks (id, "applicationId") VALUES (:id, :parent)',
                {
                    replacements: { id: randomUUID(), parent: randomUUID() },
                    transaction: dependencies.dbTransactionContext!.transaction,
                }
            );
            return success(null);
        });

        // ASSERT
        await expect(operation).rejects.toBeInstanceOf(ForeignKeyConstraintError);
        expect(await applicationsRepository.findById(pending.id)).toBeNull();
        const [rows] = await dbInstance.query('SELECT * FROM transaction_commit_checks');
        expect(rows).toEqual([]);
    });

    test('isolates concurrent outer transactions and prevents reuse of an escaped runner', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { dbTransaction, applicationsRepository } = app.diContainer.cradle;
        const firstRow = createApplication({ id: randomUUID(), name: 'First' });
        const secondRow = createApplication({ id: randomUUID(), name: 'Second' });
        const entered = createBarrier();
        const release = createBarrier();
        let escaped: typeof dbTransaction | undefined;

        // ACT
        const first = dbTransaction.execute(async (dependencies) => {
            escaped = dependencies.dbTransaction;
            await dependencies.applicationsRepository.insert(firstRow);
            entered.release();
            await release.promise;
            return success(null);
        });
        try {
            await Promise.race([entered.promise, first]);
            await dbTransaction.execute(async (dependencies) => {
                expect(await dependencies.applicationsRepository.findById(firstRow.id)).toBeNull();
                await dependencies.applicationsRepository.insert(secondRow);
                return success(null);
            });
            expect({
                first: await applicationsRepository.findById(firstRow.id),
                second: await applicationsRepository.findById(secondRow.id),
            }).toEqual({ first: null, second: secondRow });
        } finally {
            release.release();
            await first;
        }

        // ASSERT
        if (!escaped) throw new Error('Missing captured transaction runner');
        await expect(escaped.execute(async () => success(null))).rejects.toThrow(
            'already finished'
        );
        expect({
            first: await applicationsRepository.findById(firstRow.id),
            second: await applicationsRepository.findById(secondRow.id),
        }).toEqual({ first: firstRow, second: secondRow });
    });
});
