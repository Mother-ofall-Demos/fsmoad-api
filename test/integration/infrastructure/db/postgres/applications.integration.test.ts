import { QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { toApplicationDTO } from '../../../../../src/application/dtos/application/application.dto.ts';
import { APPLICATION_MAX_BYTES } from '../../../../../src/domain/constants/application.constants.ts';
import { Application } from '../../../../../src/domain/entities/application/application.entity.ts';
import { failure } from '../../../../../src/domain/shared/result.shared.ts';
import { Name } from '../../../../../src/domain/value-objects/application/name.vo.ts';
import { QuotaBytes } from '../../../../../src/domain/value-objects/application/quota-bytes.vo.ts';
import { Status } from '../../../../../src/domain/value-objects/application/status.vo.ts';
import {
    down as undoMigration,
    up as migrate,
} from '../../../../../src/infrastructure/db/migrations/0001-applications.ts';
import { DEMO_APPLICATIONS } from '../../../../../src/infrastructure/db/seed-data/applications.seed-data.ts';
import {
    down as undoSeed,
    up as seed,
} from '../../../../../src/infrastructure/db/seeders/20261107215724-demo-applications.ts';
import { createIntegrationApp } from '../../../../helpers/database/integration-app.helper.ts';

describe('applications', () => {
    test('PostgreSQL migrations, seed undo, accounting constraints, scoped persistence, and soft deletion', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            throughMigration: '0001-applications.ts',
        });
        const database = app.diContainer.cradle.dbInstance;
        const queryInterface = database.getQueryInterface();
        const {
            applicationsRepository,
            applicationModel,
            idGenerator,
            utcDateService,
            dbTransaction,
        } = app.diContainer.cradle;
        const application = Application.create(
            {
                name: Name.from('Live test'),
                status: Status.from('active'),
                quotaBytes: QuotaBytes.from(APPLICATION_MAX_BYTES),
            },
            { idGenerator, utcDateService }
        );
        // ACT
        await applicationsRepository.insert(application);
        // Simulate an existing charge. Production accounting operations will use the future quota ledger.
        await database.query('UPDATE "applications" SET "usedBytes" = $used WHERE "id" = $id', {
            bind: { used: '9007199254740993', id: application.id.value },
        });
        const persisted = await applicationsRepository.findById(application.id);
        if (!persisted) throw new Error('Missing persisted application');
        // ASSERT
        expect(toApplicationDTO(persisted).usedBytes).toBe('9007199254740993');
        const updated = await applicationsRepository.updateName(application);
        expect(updated.usedBytes.value).toBe(9_007_199_254_740_993n);
        await expect(
            database.query('UPDATE "applications" SET "quotaBytes" = -1 WHERE "id" = $id', {
                bind: { id: application.id.value },
            })
        ).rejects.toThrow();
        await expect(
            database.query(
                'UPDATE "applications" SET "usedBytes" = $used, "reservedBytes" = 1 WHERE "id" = $id',
                {
                    bind: { used: APPLICATION_MAX_BYTES.toString(), id: application.id.value },
                }
            )
        ).rejects.toThrow();
        await expect(
            database.query('UPDATE "applications" SET "status" = $status WHERE "id" = $id', {
                bind: { status: 'invalid', id: application.id.value },
            })
        ).rejects.toThrow();
        await expect(
            database.query('UPDATE "applications" SET "name" = $name WHERE "id" = $id', {
                bind: { name: '', id: application.id.value },
            })
        ).rejects.toThrow();
        const rolledBack = Application.create(
            { name: Name.from('Rollback'), status: Status.from('active') },
            { idGenerator, utcDateService }
        );
        await dbTransaction.execute(async (dependencies) => {
            await dependencies.applicationsRepository.findByIdForUpdate(application.id);
            await dependencies.applicationsRepository.insert(rolledBack);
            return failure('abort');
        });
        expect(await applicationsRepository.findById(rolledBack.id)).toBeNull();
        await seed(queryInterface);
        const page = await applicationsRepository.getAll();
        expect(page.pagination.totalRecords).toBe(4);
        const deletedPage = await applicationsRepository.getAll(
            {},
            { status: Status.from('deleted') }
        );
        expect(deletedPage.data.map((item) => item.id.value)).toEqual([DEMO_APPLICATIONS[2].id]);
        await undoSeed(queryInterface);
        expect(await applicationModel.count()).toBe(1);
        await applicationsRepository.delete(application.id);
        const deleted = await applicationsRepository.findById(application.id);
        expect({ status: deleted?.status.value, usedBytes: deleted?.usedBytes.value }).toEqual({
            status: 'deleted',
            usedBytes: 9_007_199_254_740_993n,
        });
        await applicationsRepository.delete(application.id);
        const repeatedDeletion = await applicationsRepository.findById(application.id);
        expect(repeatedDeletion?.updatedAt).toEqual(deleted?.updatedAt);
        await undoMigration(queryInterface);
        const [result] = await database.query<{ present: string | null }>(
            'SELECT to_regclass(\'applications\')::text AS "present"',
            { type: QueryTypes.SELECT }
        );
        expect(result?.present).toBeNull();
        await migrate(queryInterface);
    }, 30_000);
});
