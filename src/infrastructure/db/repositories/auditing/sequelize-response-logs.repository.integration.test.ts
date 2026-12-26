import { randomUUID } from 'node:crypto';

import { QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import { createFile } from '../../../../../test/helpers/factories/file.helper.ts';
import {
    createResponseLog,
    createResponseLogStatistics,
} from '../../../../../test/helpers/factories/response-log.helper.ts';
import { createWorkspace } from '../../../../../test/helpers/factories/workspace.helper.ts';
import { createResponseLogsRepositoryIntegrationFixture } from '../../../../../test/helpers/fixtures/integration/auditing.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { ResponseLogAlreadyExistsError } from '../../../../domain/errors/response-log.errors.ts';
import type { ResponseLogRecord } from '../../../../domain/schemas/auditing/response.schema.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { FILE_CONSTRAINTS } from '../../constraints/file.constraints.ts';
import { RESPONSE_LOG_INDEXES } from '../../constraints/response-log.constraints.ts';
import { down as undoMigration, up as migrate } from '../../migrations/0008-response-logs.ts';
import { DEMO_RESPONSE_LOGS } from '../../seed-data/response-logs.seed-data.ts';
import {
    down as undoApplicationsSeed,
    up as seedApplications,
} from '../../seeders/20261107215724-demo-applications.ts';
import { down as undoFilesSeed, up as seedFiles } from '../../seeders/20261109120000-demo-files.ts';
import {
    down as undoRequestSeed,
    up as seedRequests,
} from '../../seeders/20261216120000-demo-request-logs.ts';
import { down as undoSeed, up as seed } from '../../seeders/20261216130000-demo-response-logs.ts';
import { FILES_TABLE, RESPONSE_LOGS_TABLE } from '../../tables.ts';

describe('SequelizeResponseLogsRepository in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(
        createResponseLogsRepositoryIntegrationFixture
    );

    test('aggregates stored responses with exact large byte totals and continuously interpolated latency percentiles', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const { responseLogsRepository: repository } = app.diContainer.cradle;
        const dateFrom = new Date('2026-12-15T00:00:00Z');
        const dateTo = new Date('2026-12-15T12:00:00Z');
        const bytes = 2n ** 128n;
        for (const override of [
            {
                method: 'TRACE' as const,
                statusCode: 204,
                responseTime: 2.125,
                contentLength: bytes.toString(),
            },
            {
                method: 'QUERY' as const,
                statusCode: 302,
                responseTime: 4.375,
                contentLength: bytes.toString(),
            },
            { method: 'HEAD' as const, statusCode: 503, responseTime: 10, contentLength: '1' },
        ]) {
            await repository.insertForAdmin(
                createResponseLog({
                    id: randomUUID(),
                    applicationId: null,
                    workspaceId: null,
                    fileId: null,
                    timestamp: dateFrom,
                    ...override,
                })
            );
        }
        // ACT
        const statistics = await repository.getStatisticsForAdmin({ dateFrom, dateTo });
        // ASSERT
        expect(statistics.totalLogs).toBe(3);
        expect(statistics.byLevel).toEqual({
            trace: 0,
            debug: 0,
            info: 3,
            warn: 0,
            error: 0,
            fatal: 0,
        });
        expect(statistics.byCategory).toEqual({ access: 3, operational: 0, audit: 0 });
        expect(statistics.http).toEqual({
            totalRequests: 3,
            successfulRequests: 1,
            redirectedRequests: 1,
            clientErrors: 0,
            serverErrors: 1,
            errorRate: 33.33,
            byMethod: {
                GET: 0,
                POST: 0,
                PUT: 0,
                DELETE: 0,
                PATCH: 0,
                OPTIONS: 0,
                HEAD: 1,
                TRACE: 1,
                QUERY: 1,
            },
            byStatusCode: { '204': 1, '302': 1, '503': 1 },
            responseTime: { average: 5.5, min: 2.125, max: 10, p50: 4.38, p95: 9.44, p99: 9.89 },
        });
        expect(statistics.storage).toEqual({
            totalBytesReceived: '0',
            totalBytesSent: (2n * bytes + 1n).toString(),
        });
    });

    test('uses the caller transaction snapshot, including uncommitted rows, and returns zeroes after rollback', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const { dbTransaction, responseLogsRepository: repository } = app.diContainer.cradle;
        const query = {
            dateFrom: new Date('2026-12-15T00:00:00Z'),
            dateTo: new Date('2026-12-15T12:00:00Z'),
        };
        // ACT
        await dbTransaction.execute(
            async ({ responseLogsRepository, dbInstance, dbTransactionContext }) => {
                if (!dbTransactionContext) throw new Error('Expected a transaction context');
                await dbInstance.query("SET LOCAL TIME ZONE 'America/New_York'", {
                    transaction: dbTransactionContext.transaction,
                });
                await responseLogsRepository.insertForAdmin(
                    createResponseLog({
                        id: randomUUID(),
                        applicationId: null,
                        workspaceId: null,
                        fileId: null,
                        timestamp: query.dateFrom,
                        responseTime: 0,
                        contentLength: '0',
                    })
                );
                const statistics = await responseLogsRepository.getStatisticsForAdmin(query);
                expect(statistics.totalLogs).toBe(1);
                expect(statistics.http.responseTime).toEqual({
                    average: 0,
                    min: 0,
                    max: 0,
                    p50: 0,
                    p95: 0,
                    p99: 0,
                });
                return failure('rollback');
            }
        );
        // ASSERT
        expect(await repository.getStatisticsForAdmin(query)).toEqual(
            createResponseLogStatistics()
        );
    });

    test('round-trips exact NUMERIC content lengths, finite measurements, timestamps, and joined relations', async () => {
        // ARRANGE
        const { app, applicationId, record } = integrationFixture();
        const {
            responseLogsRepository,
            responseLogModel,
            responseLogMapper,
            applicationModel,
            workspaceModel,
            fileModel,
        } = app.diContainer.cradle;
        const log = createResponseLog({
            contentLength: (2n ** 128n).toString(),
            responseTime: 0.001,
            statusCode: 200.5,
        });
        // ACT
        const inserted = await responseLogsRepository.insert(applicationId, log);
        // ASSERT
        expect(inserted.contentLength.value).toBe(2n ** 128n);
        expect(inserted.responseTime.value).toBeCloseTo(0.001, 12);
        expect(inserted.statusCode.value).toBe(200.5);
        expect(inserted.timestamp).toEqual(log.timestamp);
        expect(inserted.application?.id.value).toBe(record.applicationId);
        expect(inserted.workspace?.id.value).toBe(record.workspaceId);
        expect(inserted.file?.id.value).toBe(record.fileId);
        expect(inserted.file?.workspace?.id.value).toBe(record.workspaceId);
        expect(await responseLogsRepository.findById(applicationId, log.id)).toEqual(inserted);
        const dto = responseLogMapper.toDTO(inserted);
        expect(JSON.stringify(dto)).toContain((2n ** 128n).toString());
        const row = await responseLogModel.findByPk(log.id.value);
        expect(row?.contentLength).toBe((2n ** 128n).toString());
        expect(row?.get()).not.toHaveProperty('createdAt');
        expect(row?.get()).not.toHaveProperty('updatedAt');
        const parents = await Promise.all([
            applicationModel.findByPk(record.applicationId!, {
                include: [{ association: 'responseLogs' }],
            }),
            workspaceModel.findByPk(record.workspaceId!, {
                include: [{ association: 'responseLogs' }],
            }),
            fileModel.findByPk(record.fileId!, { include: [{ association: 'responseLogs' }] }),
        ]);
        for (const parent of parents) {
            expect(parent?.get('responseLogs')).toHaveLength(1);
        }
    });

    test('persists every combination of nullable references and restricts application listings to owned records', async () => {
        // ARRANGE
        const { app, record, applicationId } = integrationFixture();
        const { responseLogsRepository: repository } = app.diContainer.cradle;
        const combinations = [false, true].flatMap((hasApplication) =>
            [false, true].flatMap((hasWorkspace) =>
                [false, true].map((hasFile) => ({ hasApplication, hasWorkspace, hasFile }))
            )
        );
        // ACT
        for (const { hasApplication, hasWorkspace, hasFile } of combinations) {
            const log = createResponseLog({
                id: randomUUID(),
                applicationId: hasApplication ? record.applicationId : null,
                workspaceId: hasWorkspace ? record.workspaceId : null,
                fileId: hasFile ? record.fileId : null,
            });
            const inserted = await repository.insertForAdmin(log);
            expect(inserted.applicationId).toEqual(log.applicationId);
            expect(inserted.workspaceId).toEqual(log.workspaceId);
            expect(inserted.fileId).toEqual(log.fileId);
        }
        const owned = await repository.getAll(applicationId);
        const global = await repository.getAllForAdmin();
        const correlated = await repository.getAllByRequestIdForAdmin(
            createResponseLog().requestId
        );
        // ASSERT
        expect(owned.data).toHaveLength(4);
        expect(global.data).toHaveLength(8);
        expect(correlated.data).toHaveLength(8);
    });

    test('paginates deterministically, orders lengths numerically, and isolates applications', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { responseLogsRepository: repository, applicationsRepository } =
            app.diContainer.cradle;
        const first = createResponseLog({
            id: '9b376e46-c2fc-4f75-a224-5e11f8cf0601',
            contentLength: '2',
        });
        const second = createResponseLog({
            id: '9b376e46-c2fc-4f75-a224-5e11f8cf0602',
            contentLength: '10',
        });
        await repository.insert(applicationId, first);
        await repository.insert(applicationId, second);
        await repository.insert(
            applicationId,
            createResponseLog({
                id: '9b376e46-c2fc-4f75-a224-5e11f8cf0600',
                contentLength: '1',
                timestamp: new Date('2025-01-01T00:00:00.000Z'),
            })
        );
        // ACT
        const pageOne = await repository.getAll(applicationId, { limit: 1 });
        const pageTwo = await repository.getAll(applicationId, {
            limit: 1,
            cursorId: pageOne.pagination.next!.id,
            cursorCreatedAt: new Date(pageOne.pagination.next!.createdAt),
        });
        // ASSERT
        expect(pageOne.data.map(({ id }) => id.value)).toEqual([first.id.value]);
        expect(pageTwo.data.map(({ id }) => id.value)).toEqual([second.id.value]);
        expect(pageOne.pagination).toEqual({
            limit: 1,
            hasNext: true,
            hasPrevious: false,
            next: { id: first.id.value, createdAt: first.timestamp.toISOString() },
            previous: null,
        });
        expect(pageTwo.pagination).toEqual({
            limit: 1,
            hasNext: true,
            hasPrevious: true,
            next: { id: second.id.value, createdAt: second.timestamp.toISOString() },
            previous: { id: second.id.value, createdAt: second.timestamp.toISOString() },
        });
        const previous = await repository.getAll(applicationId, {
            limit: 1,
            direction: 'previous',
            cursorId: pageTwo.pagination.previous!.id,
            cursorCreatedAt: new Date(pageTwo.pagination.previous!.createdAt),
        });
        expect(previous.data.map(({ id }) => id.value)).toEqual([first.id.value]);
        expect(previous.pagination).toEqual(pageOne.pagination);
        const sorted = await repository.getAll(applicationId, {
            order: [{ field: 'contentLength', direction: 'ASC' }],
        });
        expect(sorted.data.map(({ contentLength }) => contentLength.value)).toEqual([1n, 2n, 10n]);
        const sortedPage = await repository.getAll(applicationId, {
            limit: 1,
            cursorId: first.id.value,
            cursorCreatedAt: first.timestamp,
            order: [
                { field: 'contentLength', direction: 'ASC' },
                { field: 'timestamp', direction: 'DESC' },
            ],
        });
        expect(sortedPage.data.map(({ id }) => id.value)).toEqual([second.id.value]);
        expect(sortedPage.pagination).toEqual({
            limit: 1,
            hasNext: false,
            hasPrevious: true,
            next: null,
            previous: { id: second.id.value, createdAt: second.timestamp.toISOString() },
        });
        const other = await applicationsRepository.insert(createApplication({ id: randomUUID() }));
        expect(await repository.findById(other.id, first.id)).toBeNull();
        await expect(repository.insert(other.id, first)).rejects.toBeInstanceOf(DomainError);
        const otherPage = await repository.getAll(other.id);
        expect(otherPage.data).toHaveLength(0);
        await expect(
            repository.getAll(other.id, {
                cursorId: first.id.value,
                cursorCreatedAt: first.timestamp,
            })
        ).rejects.toThrow('Cursor does not match a record in this collection');
        await expect(
            repository.getAllForAdmin({ cursorId: first.id.value, cursorCreatedAt: new Date(0) })
        ).rejects.toThrow('Cursor does not match a record in this collection');
        await expect(
            repository.getAllForAdmin(
                { cursorId: first.id.value, cursorCreatedAt: first.timestamp },
                {
                    qMessage: 'no-such-message',
                }
            )
        ).rejects.toThrow('Cursor does not match a record in this collection');
    });

    test('rejects workspace and file references to a different application', async () => {
        // ARRANGE
        const { app } = integrationFixture();
        const {
            applicationsRepository,
            workspacesRepository,
            filesRepository,
            responseLogsRepository: repository,
        } = app.diContainer.cradle;
        const other = await applicationsRepository.insert(createApplication({ id: randomUUID() }));
        const otherWorkspace = await workspacesRepository.insert(
            other.id,
            createWorkspace({ id: randomUUID(), applicationId: other.id.value })
        );
        const otherFile = await filesRepository.insert(
            { applicationId: other.id, workspaceId: otherWorkspace.id },
            createFile({
                id: randomUUID(),
                objectId: randomUUID(),
                applicationId: other.id.value,
                workspaceId: otherWorkspace.id.value,
            })
        );
        // ACT
        for (const references of [
            { workspaceId: otherWorkspace.id.value, fileId: null },
            { workspaceId: null, fileId: otherFile.id.value },
        ]) {
            // ASSERT
            await expect(
                repository.insertForAdmin(createResponseLog({ id: randomUUID(), ...references }))
            ).rejects.toThrow('different application or workspace');
        }
    });

    test('preserves recorded workspace context when a file moves and the old workspace is removed', async () => {
        // ARRANGE
        const { app, applicationId, record } = integrationFixture();
        const {
            responseLogsRepository: repository,
            workspacesRepository,
            workspaceModel,
            filesRepository,
        } = app.diContainer.cradle;
        const log = createResponseLog();
        await repository.insert(applicationId, log);
        const destination = await workspacesRepository.insert(
            applicationId,
            createWorkspace({
                id: randomUUID(),
                applicationId: applicationId.value,
                name: 'destination',
                slug: 'destination',
            })
        );
        // ACT
        await filesRepository.updateWorkspace(
            { applicationId, workspaceId: log.workspaceId! },
            createFile({ workspaceId: destination.id.value })
        );
        const moved = await repository.findById(applicationId, log.id);
        // ASSERT
        expect(moved?.workspaceId?.value).toBe(record.workspaceId);
        expect(moved?.file?.workspaceId).toEqual(destination.id);
        await workspaceModel.destroy({ where: { id: record.workspaceId! } });
        const retained = await repository.findById(applicationId, log.id);
        expect(retained?.workspaceId).toBeNull();
        expect(retained?.fileId?.value).toBe(record.fileId);
        expect(retained?.file?.workspaceId).toEqual(destination.id);
    });

    test('clears only the deleted parent link and retains the audit data through physical deletion', async () => {
        // ARRANGE
        const { app, applicationId, record } = integrationFixture();
        const {
            responseLogsRepository: repository,
            applicationsRepository,
            applicationModel,
            workspaceModel,
            fileModel,
        } = app.diContainer.cradle;
        const log = createResponseLog();
        await repository.insert(applicationId, log);
        // ACT
        await applicationsRepository.delete(applicationId);
        const softDeleted = await repository.findByIdForAdmin(log.id);
        // ASSERT
        expect(softDeleted?.applicationId).toEqual(applicationId);
        expect(softDeleted?.application?.status.value).toBe('deleted');
        await fileModel.destroy({ where: { id: record.fileId! } });
        const withoutFile = await repository.findByIdForAdmin(log.id);
        expect(withoutFile?.fileId).toBeNull();
        expect(withoutFile?.file).toBeNull();
        expect(withoutFile?.applicationId).toEqual(applicationId);
        expect(withoutFile?.workspaceId?.value).toBe(record.workspaceId);
        await workspaceModel.destroy({ where: { id: record.workspaceId! } });
        const withoutWorkspace = await repository.findByIdForAdmin(log.id);
        expect(withoutWorkspace?.workspaceId).toBeNull();
        expect(withoutWorkspace?.applicationId).toEqual(applicationId);
        await applicationModel.destroy({ where: { id: applicationId.value } });
        const retained = await repository.findByIdForAdmin(log.id);
        expect(retained?.applicationId).toBeNull();
        expect(retained?.message).toEqual(log.message);
        expect(retained?.contentLength).toEqual(log.contentLength);
        expect(retained?.timestamp).toEqual(log.timestamp);
        const global = await repository.getAllForAdmin();
        const correlated = await repository.getAllByRequestIdForAdmin(log.requestId);
        expect(global.data).toEqual([retained]);
        expect(correlated.data).toEqual([retained]);
        expect(await repository.findById(applicationId, log.id)).toBeNull();
    });

    test('uses fresh transaction repositories, sees uncommitted changes, rolls back failures, and commits success', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { dbTransaction, responseLogsRepository: repository } = app.diContainer.cradle;
        const log = createResponseLog();
        // ACT
        await dbTransaction.execute(async ({ responseLogsRepository }) => {
            expect(responseLogsRepository).not.toBe(repository);
            await responseLogsRepository.insert(applicationId, log);
            expect(await responseLogsRepository.findById(applicationId, log.id)).not.toBeNull();
            expect(await repository.findByIdForAdmin(log.id)).toBeNull();
            return failure('abort');
        });
        // ASSERT
        expect(await repository.findByIdForAdmin(log.id)).toBeNull();
        const anonymous = createResponseLog({
            id: randomUUID(),
            applicationId: null,
            workspaceId: null,
            fileId: null,
        });
        await dbTransaction.execute(async ({ responseLogsRepository }) => {
            await responseLogsRepository.insert(applicationId, log);
            await responseLogsRepository.insertForAdmin(anonymous);
            return success('committed');
        });
        expect(await repository.findByIdForAdmin(log.id)).not.toBeNull();
        expect(await repository.findByIdForAdmin(anonymous.id)).toEqual(anonymous);
        expect(app.diContainer.cradle.dbTransactionContext).toBeNull();
    });

    test('maps duplicate identities and missing parents to domain errors', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { responseLogsRepository: repository } = app.diContainer.cradle;
        const log = createResponseLog();
        await repository.insert(applicationId, log);
        // ACT
        const actual = repository.insert(applicationId, log);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(ResponseLogAlreadyExistsError);
        for (const [field, entity] of [
            ['applicationId', 'Application'],
            ['workspaceId', 'Workspace'],
            ['fileId', 'File'],
        ] as const) {
            const id = randomUUID();
            const orphan = createResponseLog({
                id: randomUUID(),
                applicationId: null,
                workspaceId: null,
                fileId: null,
                [field]: id,
            });
            await expect(repository.insertForAdmin(orphan)).rejects.toThrow(
                new EntityNotFoundError(entity, id)
            );
        }
    });

    test('enforces response constraints even when model validation is bypassed', async () => {
        // ARRANGE
        const { app, record } = integrationFixture();
        const { responseLogModel } = app.diContainer.cradle;
        // ACT
        for (const invalid of [
            { requestId: randomUUID() },
            { method: 'get' },
            { endpoint: 'files' },
            { level: 'INFO' },
            { statusCode: 99 },
            { statusCode: 600 },
            { statusCode: Number.NaN },
            { responseTime: -1 },
            { responseTime: Number.POSITIVE_INFINITY },
            { responseTime: Number.NaN },
            { contentLength: '-1' },
            { contentLength: '1.5' },
            { contentLength: 'NaN' },
            { contentLength: 'Infinity' },
            { contentType: '' },
            { message: '' },
            { timestamp: null },
        ]) {
            await expect(
                responseLogModel.create(
                    { ...record, id: randomUUID(), ...invalid } as ResponseLogRecord,
                    { validate: false }
                )
            ).rejects.toThrow();
        }
        // ASSERT
        expect(await responseLogModel.count()).toBe(0);
        for (const [endpoint, method] of [
            ['/', 'GET'],
            ['/files/', 'TRACE'],
            ['//files', 'QUERY'],
            ['*', 'OPTIONS'],
        ] as const) {
            await expect(
                responseLogModel.create({ ...record, id: randomUUID(), endpoint, method })
            ).resolves.toBeDefined();
        }
    });

    test('seeds correlated synthetic responses, undoes only fixture rows, and replays the migration', async () => {
        // ARRANGE
        const { app, applicationId, record } = integrationFixture();
        const {
            dbInstance,
            responseLogModel,
            responseLogsRepository: repository,
            requestLogsRepository,
        } = app.diContainer.cradle;
        const qi = dbInstance.getQueryInterface();
        const existing = createResponseLog({ id: randomUUID() });
        await repository.insert(applicationId, existing);
        await seedApplications(qi);
        await seedFiles(qi);
        await seedRequests(qi);
        // ACT
        await seed(qi);
        // ASSERT
        expect(await responseLogModel.count()).toBe(DEMO_RESPONSE_LOGS.length + 1);
        const seeded = await responseLogModel.findByPk(DEMO_RESPONSE_LOGS[0].id);
        expect(seeded?.contentLength).toBe('128');
        expect(seeded?.timestamp).toBeInstanceOf(Date);
        const requestPage = await requestLogsRepository.getAllByRequestIdForAdmin(
            createResponseLog({ requestId: DEMO_RESPONSE_LOGS[0].requestId }).requestId
        );
        expect(requestPage.data).toHaveLength(1);
        await undoSeed(qi);
        expect(await responseLogModel.count()).toBe(1);
        expect(await repository.findById(applicationId, existing.id)).not.toBeNull();
        await undoRequestSeed(qi);
        await undoFilesSeed(qi);
        await undoApplicationsSeed(qi);
        await undoMigration(qi);
        const [result] = await dbInstance.query<{ present: string | null }>(
            'SELECT to_regclass($table)::text AS "present"',
            { bind: { table: RESPONSE_LOGS_TABLE }, type: QueryTypes.SELECT }
        );
        expect(result?.present).toBeNull();
        const constraints = await dbInstance.query<{ conname: string }>(
            'SELECT conname FROM pg_constraint WHERE conrelid = to_regclass($table) AND conname = $constraint',
            {
                bind: { table: FILES_TABLE, constraint: FILE_CONSTRAINTS.ID_APPLICATION_ID_UNIQUE },
                type: QueryTypes.SELECT,
            }
        );
        expect(constraints).toEqual([]);
        await migrate(qi);
        expect(await responseLogModel.count()).toBe(0);
        await expect(
            responseLogModel.create({ ...record, id: randomUUID(), endpoint: '/', method: 'QUERY' })
        ).resolves.toBeDefined();
        const indexes = await qi.showIndex(RESPONSE_LOGS_TABLE);
        expect(indexes).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: RESPONSE_LOG_INDEXES.APPLICATION_TIMESTAMP_INDEX }),
                expect.objectContaining({ name: RESPONSE_LOG_INDEXES.WORKSPACE_TIMESTAMP_INDEX }),
                expect.objectContaining({ name: RESPONSE_LOG_INDEXES.FILE_TIMESTAMP_INDEX }),
                expect.objectContaining({ name: RESPONSE_LOG_INDEXES.TIMESTAMP_INDEX }),
                expect.objectContaining({ name: RESPONSE_LOG_INDEXES.REQUEST_ID_INDEX }),
            ])
        );
    });
});
