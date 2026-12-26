import { randomUUID } from 'node:crypto';

import { QueryTypes } from 'sequelize';
import { describe, expect, test } from 'vitest';

import { createApplication } from '../../../../../test/helpers/factories/application.helper.ts';
import {
    createRequestLog,
    createRequestLogRecord,
} from '../../../../../test/helpers/factories/request-log.helper.ts';
import { createRequestLogsRepositoryIntegrationFixture } from '../../../../../test/helpers/fixtures/integration/auditing.helper.ts';
import { useIntegrationFixture } from '../../../../../test/helpers/shared/integration-fixture.helper.ts';
import { DomainError, EntityNotFoundError } from '../../../../domain/errors/domain.error.ts';
import { RequestLogAlreadyExistsError } from '../../../../domain/errors/request-log.errors.ts';
import type { RequestLogRecord } from '../../../../domain/schemas/auditing/request.schema.ts';
import { failure, success } from '../../../../domain/shared/result.shared.ts';
import { Id as ApplicationId } from '../../../../domain/value-objects/application/id.vo.ts';
import { REQUEST_LOG_INDEXES } from '../../constraints/request-log.constraints.ts';
import { down as undoMigration, up as migrate } from '../../migrations/0007-request-logs.ts';
import { DEMO_REQUEST_LOGS } from '../../seed-data/request-logs.seed-data.ts';
import {
    down as undoApplicationsSeed,
    up as seedApplications,
} from '../../seeders/20261107215724-demo-applications.ts';
import { down as undoSeed, up as seed } from '../../seeders/20261216120000-demo-request-logs.ts';
import { REQUEST_LOGS_TABLE } from '../../tables.ts';

describe('SequelizeRequestLogsRepository in PostgreSQL', () => {
    const integrationFixture = useIntegrationFixture(createRequestLogsRepositoryIntegrationFixture);

    test('round-trips JSONB details, exact domain timestamps, and both sides of the application relation', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { requestLogsRepository, requestLogModel, requestLogMapper, applicationModel } =
            app.diContainer.cradle;
        const log = createRequestLog({ applicationId: applicationId.value, application: null });

        // ACT
        const inserted = await requestLogsRepository.insert(applicationId, log);
        // ASSERT
        expect(inserted.id).toEqual(log.id);
        expect(inserted.details).toEqual(log.details);
        expect(inserted.timestamp).toEqual(log.timestamp);
        expect(inserted.application?.id).toEqual(applicationId);
        expect(await requestLogsRepository.findById(applicationId, log.id)).toEqual(inserted);
        expect(requestLogMapper.toDTO(inserted).timestamp).toBe('2026-12-16T10:00:00.000Z');

        const parent = await applicationModel.findByPk(applicationId.value, {
            include: [{ association: 'requestLogs' }],
        });
        expect(parent?.get('requestLogs')).toHaveLength(1);
        const row = await requestLogModel.findByPk(log.id.value, {
            include: [{ association: 'application' }],
        });
        expect(row?.get('application')).toMatchObject({ id: applicationId.value });
        expect(row?.details).toEqual(createRequestLogRecord().details);
        expect(row?.get()).not.toHaveProperty('createdAt');
        expect(row?.get()).not.toHaveProperty('updatedAt');
        const [types] = await app.diContainer.cradle.dbInstance.query<{
            detailsType: string;
            timestampType: string;
        }>(
            `SELECT pg_typeof("details")::text AS "detailsType", pg_typeof("timestamp")::text AS "timestampType" FROM "${REQUEST_LOGS_TABLE}" LIMIT 1`,
            { type: QueryTypes.SELECT }
        );
        expect(types?.detailsType).toBe('jsonb');
        expect(types?.timestampType).toBe('timestamp with time zone');
    });

    test.each([
        {
            interval: 'minute' as const,
            dateFrom: '2026-12-16T00:00:30.000Z',
            dateTo: '2026-12-16T00:02:00.000Z',
            timestamps: ['2026-12-16T00:00:00.000Z', '2026-12-16T00:01:00.000Z'],
        },
        {
            interval: 'day' as const,
            dateFrom: '2026-12-16T12:00:00.000Z',
            dateTo: '2026-12-18T00:00:00.000Z',
            timestamps: ['2026-12-16T00:00:00.000Z', '2026-12-17T00:00:00.000Z'],
        },
    ])(
        'aligns partial $interval buckets to UTC independently of the session timezone',
        async ({ interval, dateFrom, dateTo, timestamps }) => {
            // ARRANGE
            const { app } = integrationFixture();
            const { requestLogsRepository, dbTransaction } = app.diContainer.cradle;
            await requestLogsRepository.insertForSystem(
                createRequestLog({
                    id: randomUUID(),
                    applicationId: null,
                    timestamp: new Date(dateFrom),
                    method: 'TRACE',
                })
            );
            await requestLogsRepository.insertForSystem(
                createRequestLog({
                    id: randomUUID(),
                    applicationId: null,
                    timestamp: new Date(dateTo),
                })
            );

            // ACT
            const result = await dbTransaction.execute(
                async ({ dbInstance, dbTransactionContext, requestLogsRepository: repository }) => {
                    if (!dbTransactionContext) throw new Error('Expected a transaction context');
                    await dbInstance.query("SET LOCAL TIME ZONE 'America/New_York'", {
                        transaction: dbTransactionContext.transaction,
                    });
                    const statistics = await repository.getStatisticsForAdmin({
                        dateFrom: new Date(dateFrom),
                        dateTo: new Date(dateTo),
                        interval,
                    });
                    expect(statistics.overview).toEqual({
                        totalRequests: 1,
                        uniqueRequestIds: 1,
                        uniqueApplications: 0,
                        uniqueEndpoints: 1,
                        uniqueActions: 1,
                        requestsWithApplication: 0,
                        requestsWithoutApplication: 1,
                    });
                    expect(statistics.byApplication).toEqual([]);
                    expect(statistics.byMethod.TRACE).toBe(1);
                    expect(statistics.timeSeries).toEqual({
                        interval,
                        data: [
                            { timestamp: timestamps[0], totalRequests: 1 },
                            { timestamp: timestamps[1], totalRequests: 0 },
                        ],
                    });
                    expect(statistics.traffic).toMatchObject({
                        peakRequestsPerMinute: 1,
                        peakRequestsPerHour: 1,
                    });
                    return success('verified');
                }
            );
            // ASSERT
            expect(result).toEqual(success('verified'));
        }
    );

    test('isolates application reads and writes while offering global administrative lookups and stable pagination', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { requestLogsRepository: repository, applicationsRepository } =
            app.diContainer.cradle;
        const other = await applicationsRepository.insert(createApplication({ id: randomUUID() }));
        const first = createRequestLog({ applicationId: applicationId.value });
        const second = createRequestLog({
            id: 'c4a5d97b-7b50-46df-9889-c8f5fc17cc89',
            applicationId: applicationId.value,
        });
        const otherLog = createRequestLog({
            id: randomUUID(),
            applicationId: other.id.value,
            requestId: `request-${randomUUID()}`,
        });
        // ACT
        const insertedFirst = await repository.insert(applicationId, first);
        await repository.insert(applicationId, second);
        const insertedOther = await repository.insert(other.id, otherLog);

        // ASSERT
        expect(await repository.findById(applicationId, first.id)).toEqual(insertedFirst);
        expect(await repository.findById(other.id, otherLog.id)).toEqual(insertedOther);
        expect(await repository.findById(other.id, first.id)).toBeNull();
        expect(await repository.findById(applicationId, otherLog.id)).toBeNull();
        expect(await repository.findByIdForAdmin(first.id)).toEqual(insertedFirst);
        expect(await repository.findByIdForAdmin(otherLog.id)).toEqual(insertedOther);
        await expect(repository.insert(other.id, first)).rejects.toBeInstanceOf(DomainError);
        const pageOne = await repository.getAll(applicationId, { limit: 1 });
        const pageTwo = await repository.getAll(applicationId, {
            limit: 1,
            cursorId: first.id.value,
            cursorCreatedAt: first.timestamp,
        });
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
            hasPrevious: true,
            hasNext: false,
            next: null,
            previous: { id: second.id.value, createdAt: second.timestamp.toISOString() },
        });
        const otherPage = await repository.getAll(other.id);
        const globalPage = await repository.getAllForAdmin();
        expect(otherPage.data).toHaveLength(1);
        expect(globalPage.data).toHaveLength(3);
        const correlated = await repository.getAllByRequestIdForAdmin(first.requestId);
        expect(correlated.data.map(({ id }) => id.value)).toEqual([
            first.id.value,
            second.id.value,
        ]);
        const previous = await repository.getAll(applicationId, {
            limit: 1,
            cursorId: second.id.value,
            cursorCreatedAt: second.timestamp,
            direction: 'previous',
        });
        expect(previous.data.map(({ id }) => id.value)).toEqual([first.id.value]);
        expect(previous.pagination).toEqual({
            limit: 1,
            hasNext: true,
            hasPrevious: false,
            next: { id: first.id.value, createdAt: first.timestamp.toISOString() },
            previous: null,
        });
        await expect(
            repository.getAll(other.id, {
                cursorId: first.id.value,
                cursorCreatedAt: first.timestamp,
            })
        ).rejects.toThrow('Cursor does not match a record in this collection');
    });

    test('filters matching actions in PostgreSQL before paginating the handler result', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { getAllRequestLogsHandler, requestLogsRepository } = app.diContainer.cradle;
        const dateFrom = new Date('2026-12-16T10:00:00.000Z');
        const dateTo = new Date('2026-12-16T11:00:00.000Z');
        const matching = { applicationId: applicationId.value, action: String.raw`read_%\file` };
        const first = createRequestLog({ ...matching, timestamp: dateFrom });
        const second = createRequestLog({ ...matching, id: randomUUID(), timestamp: dateTo });
        const similar = createRequestLog({
            ...matching,
            id: randomUUID(),
            timestamp: dateFrom,
            action: String.raw`readXY\file`,
        });
        const outside = createRequestLog({
            ...matching,
            id: randomUUID(),
            timestamp: new Date('2026-12-16T12:00:00.000Z'),
        });
        for (const log of [first, second, similar, outside]) {
            await requestLogsRepository.insert(applicationId, log);
        }

        // ACT
        const page = await getAllRequestLogsHandler.execute({
            pagination: { limit: 1, cursorId: second.id.value, cursorCreatedAt: second.timestamp },
            filters: {
                qAction: String.raw`  D_%\F  `,
                method: first.method.value,
                endpoint: first.endpoint.value,
                applicationId: applicationId.value,
                dateFrom,
                dateTo,
            },
        });

        // ASSERT
        expect(page.data.map(({ id }) => id)).toEqual([first.id.value]);
        expect(page.pagination).toEqual({
            limit: 1,
            hasNext: false,
            hasPrevious: true,
            next: null,
            previous: { id: first.id.value, createdAt: first.timestamp.toISOString() },
        });
        await expect(
            getAllRequestLogsHandler.execute({
                pagination: { cursorId: similar.id.value, cursorCreatedAt: similar.timestamp },
                filters: { qAction: matching.action },
            })
        ).rejects.toThrow('Cursor does not match a record in this collection');
    });

    test('retains the complete audit record when its owning application is physically removed', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const {
            requestLogsRepository: repository,
            applicationsRepository,
            applicationModel,
        } = app.diContainer.cradle;
        const log = createRequestLog({ applicationId: applicationId.value });
        await repository.insert(applicationId, log);

        // ACT
        await applicationsRepository.delete(applicationId);
        const afterSoftDelete = await repository.findByIdForAdmin(log.id);
        // ASSERT
        expect(afterSoftDelete?.applicationId).toEqual(applicationId);
        expect(afterSoftDelete?.application?.status.value).toBe('deleted');
        await applicationModel.destroy({ where: { id: applicationId.value } });

        const retained = await repository.findByIdForAdmin(log.id);
        expect(retained?.applicationId).toBeNull();
        expect(retained?.application).toBeNull();
        expect(retained?.requestId).toEqual(log.requestId);
        expect(retained?.details).toEqual(log.details);
        expect(retained?.timestamp).toEqual(log.timestamp);
        expect(await repository.findById(applicationId, log.id)).toBeNull();
        const scopedPage = await repository.getAll(applicationId);
        const globalPage = await repository.getAllForAdmin();
        const correlated = await repository.getAllByRequestIdForAdmin(log.requestId);
        expect(scopedPage.data).toHaveLength(0);
        expect(globalPage.data).toEqual([retained]);
        expect(correlated.data).toEqual([retained]);
        await expect(repository.insert(applicationId, retained!)).rejects.toThrow(
            'different application'
        );
    });

    test('binds a fresh repository to managed transactions and supports commit and rollback', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { dbTransaction, requestLogsRepository: repository } = app.diContainer.cradle;
        const log = createRequestLog({ applicationId: applicationId.value });

        // ACT
        const result = await dbTransaction.execute(async (dependencies) => {
            expect(dependencies.requestLogsRepository).not.toBe(repository);
            expect(dependencies.requestLogsRepository).toBe(dependencies.requestLogsRepository);
            await dependencies.requestLogsRepository.insert(applicationId, log);
            expect(
                await dependencies.requestLogsRepository.findById(applicationId, log.id)
            ).not.toBeNull();
            const page = await dependencies.requestLogsRepository.getAllForAdmin();
            expect(page.data).toHaveLength(1);
            expect(await repository.findByIdForAdmin(log.id)).toBeNull();
            return failure('abort');
        });
        // ASSERT
        expect(result).toEqual(failure('abort'));
        expect(await repository.findByIdForAdmin(log.id)).toBeNull();

        await dbTransaction.execute(async ({ requestLogsRepository }) => {
            await requestLogsRepository.insert(applicationId, log);
            return success('committed');
        });
        expect(await repository.findByIdForAdmin(log.id)).not.toBeNull();
        expect(app.diContainer.cradle.dbTransactionContext).toBeNull();
    });

    test('maps duplicate identities and missing parent applications without making request IDs unique', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { requestLogsRepository: repository } = app.diContainer.cradle;
        const log = createRequestLog({ applicationId: applicationId.value });
        await repository.insert(applicationId, log);
        // ACT
        const actual = repository.insert(applicationId, log);

        // ASSERT
        await expect(actual).rejects.toBeInstanceOf(RequestLogAlreadyExistsError);
        const missing = ApplicationId.from(randomUUID());
        await expect(
            repository.insert(
                missing,
                createRequestLog({ id: randomUUID(), applicationId: missing.value })
            )
        ).rejects.toThrow(new EntityNotFoundError('Application', missing.value));
        await repository.insert(
            applicationId,
            createRequestLog({ id: randomUUID(), applicationId: applicationId.value })
        );
        const correlated = await repository.getAllByRequestIdForAdmin(log.requestId);
        expect(correlated.data).toHaveLength(2);
    });

    test('enforces persisted request fields and required JSON details even when model validation is bypassed', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { requestLogModel } = app.diContainer.cradle;
        const record = createRequestLogRecord({ applicationId: applicationId.value });
        // ACT
        for (const invalid of [
            { requestId: randomUUID() },
            { requestId: 'request-not-a-uuid' },
            { method: 'get' },
            { action: '' },
            { endpoint: '/files/a b' },
            { timestamp: null },
            { details: null },
            { details: [] },
            { details: {} },
            { details: { actualEndpoint: '/files', pathParams: {}, queryParams: {} } },
            { details: { ...record.details, actualEndpoint: null } },
        ]) {
            await expect(
                requestLogModel.create(
                    { ...record, id: randomUUID(), ...invalid } as RequestLogRecord,
                    { validate: false }
                )
            ).rejects.toThrow();
        }
        // ASSERT
        await expect(
            requestLogModel.create({
                ...record,
                details: {
                    actualEndpoint: '/files',
                    pathParams: null,
                    queryParams: ['filter'],
                    body: false,
                },
            })
        ).resolves.toBeDefined();
        expect(await requestLogModel.count()).toBe(1);
    });

    test('persists ownerless requests with root, trailing-slash and wildcard targets', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { requestLogsRepository: repository } = app.diContainer.cradle;
        // ACT
        for (const [endpoint, method] of [
            ['/', 'GET'],
            ['/files/', 'TRACE'],
            ['//files', 'QUERY'],
            ['*', 'OPTIONS'],
        ] as const) {
            const log = createRequestLog({
                id: randomUUID(),
                applicationId: null,
                endpoint,
                method,
                details: {
                    actualEndpoint: endpoint,
                    pathParams: null,
                    queryParams: null,
                    body: null,
                },
            });
            // ASSERT
            expect(await repository.insertForSystem(log)).toEqual(log);
            expect(await repository.findByIdForAdmin(log.id)).toEqual(log);
            expect(await repository.findById(applicationId, log.id)).toBeNull();
        }
    });

    test('seeds synthetic JSON data, undoes only fixture rows, and replays the migration', async () => {
        // ARRANGE
        const { app, applicationId } = integrationFixture();
        const { dbInstance, requestLogModel, requestLogsRepository } = app.diContainer.cradle;
        const qi = dbInstance.getQueryInterface();
        const existing = createRequestLog({ applicationId: applicationId.value });
        await requestLogsRepository.insert(applicationId, existing);
        await seedApplications(qi);
        // ACT
        await seed(qi);
        // ASSERT
        expect(await requestLogModel.count()).toBe(DEMO_REQUEST_LOGS.length + 1);
        const seeded = await requestLogModel.findByPk(DEMO_REQUEST_LOGS[0].id);
        expect(seeded?.details).toEqual(DEMO_REQUEST_LOGS[0].details);
        expect(seeded?.timestamp).toBeInstanceOf(Date);
        const orphan = await requestLogModel.findByPk(DEMO_REQUEST_LOGS[2].id);
        expect(orphan?.applicationId).toBeNull();

        await undoSeed(qi);
        expect(await requestLogModel.count()).toBe(1);
        expect(await requestLogsRepository.findById(applicationId, existing.id)).not.toBeNull();
        await undoApplicationsSeed(qi);
        await undoMigration(qi);
        const [result] = await dbInstance.query<{ present: string | null }>(
            'SELECT to_regclass($table)::text AS "present"',
            { bind: { table: REQUEST_LOGS_TABLE }, type: QueryTypes.SELECT }
        );
        expect(result?.present).toBeNull();
        await migrate(qi);
        expect(await requestLogModel.count()).toBe(0);
        await expect(
            requestLogModel.create(
                createRequestLogRecord({
                    id: randomUUID(),
                    applicationId: null,
                    endpoint: '/',
                    method: 'QUERY',
                    details: {
                        actualEndpoint: '/',
                        pathParams: null,
                        queryParams: null,
                        body: null,
                    },
                })
            )
        ).resolves.toBeDefined();
        const indexes = await qi.showIndex(REQUEST_LOGS_TABLE);
        expect(indexes).toEqual(
            expect.arrayContaining([
                expect.objectContaining({ name: REQUEST_LOG_INDEXES.APPLICATION_TIMESTAMP_INDEX }),
                expect.objectContaining({ name: REQUEST_LOG_INDEXES.TIMESTAMP_INDEX }),
                expect.objectContaining({ name: REQUEST_LOG_INDEXES.REQUEST_ID_INDEX }),
            ])
        );
    });
});
