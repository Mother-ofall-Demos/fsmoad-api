import { randomUUID } from 'node:crypto';
import { setImmediate } from 'node:timers/promises';

import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import { RequestId } from '../../../../src/domain/value-objects/request-id.vo.ts';
import { createBarrier } from '../../../helpers/concurrency/barrier.helper.ts';
import { ApiTestDatabase } from '../../../helpers/database/database.helper.ts';
import { createApplication } from '../../../helpers/factories/application.helper.ts';
import { createFile } from '../../../helpers/factories/file.helper.ts';
import { createWorkspace } from '../../../helpers/factories/workspace.helper.ts';
import { createApplicationTokenHeaders } from '../../../helpers/http/api.helper.ts';
import { buildTestApp, TEST_ADMIN_HEADERS } from '../../../helpers/http/app.helper.ts';

describe('Response auditing through the global API lifecycle', () => {
    let app: FastifyInstance;
    let database: ApiTestDatabase;

    beforeAll(async () => {
        database = await ApiTestDatabase.create();
    });
    beforeEach(async () => {
        await database.clear();
        app = await buildTestApp({
            database,
            environment: { CORS_ORIGINS: '*' },
            routes: async (routes) => {
                routes.get('/test/failed-response', async () => {
                    throw new Error('private failure details');
                });
            },
        });
    });
    afterEach(async () => {
        vi.restoreAllMocks();
        await app?.close();
    });
    afterAll(async () => {
        await database?.close();
    });

    async function readResponseLog(header: unknown) {
        const requestId = RequestId.from(String(header));
        const { responseLogsRepository } = app.diContainer.cradle;
        return vi.waitFor(async () => {
            const logs = await responseLogsRepository.getAllByRequestIdForAdmin(requestId);
            expect(logs.data).toHaveLength(1);
            return logs.data[0]!;
        });
    }

    test.each([
        ['/v1/admin/logs/requests', 200],
        [`/v1/admin/logs/requests/${randomUUID()}`, 404],
        ['/v1/admin/logs/requests/statistics', 200],
        ['/v1/admin/logs/responses', 200],
        [`/v1/admin/logs/responses/${randomUUID()}`, 404],
        ['/v1/admin/logs/responses/statistics', 200],
        ['/v1/admin/logs/statistics', 200],
    ] as const)('excludes auditing GET %s from both logs', async (url, statusCode) => {
        const rejected = await app.inject({ method: 'GET', url });
        expect(rejected.statusCode).toBe(401);

        const response = await app.inject({ method: 'GET', url, headers: TEST_ADMIN_HEADERS });
        expect(response.statusCode, response.body).toBe(statusCode);
        await app.drainResponseAudits();

        const { requestLogModel, responseLogModel } = app.diContainer.cradle;
        expect(await requestLogModel.count()).toBe(0);
        expect(await responseLogModel.count()).toBe(0);
    });

    test.each(['/documentation', '/reference', '/nested/api-docs/'])(
        'excludes Swagger documentation and assets under %s from both logs',
        async (routePrefix) => {
            await app.close();
            app = await buildTestApp({
                database,
                environment: { SWAGGER_ROUTE_PREFIX: routePrefix },
            });

            const prefix = routePrefix.replace(/\/$/, '');
            for (const [path, statusCode] of [
                ['', 200],
                ['/', 200],
                ['/json', 200],
                ['/yaml', 200],
                ['/static/index.html', 302],
                ['/static/swagger-initializer.js', 200],
                ['/static/swagger-ui.css?version=1', 200],
                ['/static/swagger-ui-bundle.js', 200],
                ['/static/swagger-ui-standalone-preset.js', 200],
                ['/static/oauth2-redirect.html', 200],
            ] as const) {
                if (path === '' && routePrefix.endsWith('/')) continue;
                const response = await app.inject({ method: 'GET', url: `${prefix}${path}` });
                expect(response.statusCode, path).toBe(statusCode);
            }
            await app.drainResponseAudits();

            const { requestLogModel, responseLogModel } = app.diContainer.cradle;
            expect(await requestLogModel.count()).toBe(0);
            expect(await responseLogModel.count()).toBe(0);
        }
    );

    test('correlates an authenticated response with its request and addressed workspace', async () => {
        const { applicationsRepository, requestLogsRepository } = app.diContainer.cradle;
        const owner = await applicationsRepository.insert(createApplication());
        const headers = await createApplicationTokenHeaders(app, owner.id);
        const created = await app.inject({
            method: 'POST',
            url: '/v1/workspaces',
            headers,
            payload: { title: 'Documents', description: 'Files' },
        });
        expect(created.statusCode).toBe(200);
        await readResponseLog(created.headers['x-request-id']);
        const workspaceId = created.json().id;

        const response = await app.inject({
            url: `/v1/workspaces/${workspaceId}?token=private-query-value`,
            headers,
        });
        expect(response.statusCode).toBe(200);
        const log = await readResponseLog(response.headers['x-request-id']);
        const requests = await requestLogsRepository.getAllByRequestIdForAdmin(log.requestId);
        expect(requests.data).toHaveLength(1);
        expect(log.applicationId).toEqual(owner.id);
        expect(log.workspaceId?.value).toBe(workspaceId);
        expect(log.fileId).toBeNull();
        expect(log.endpoint.value).toBe('/v1/workspaces/:workspaceId');
        expect(log.method.value).toBe('GET');
        expect(log.responseTime.value).toBeGreaterThan(0);
        expect(log.contentLength.value).toBe(BigInt(response.rawPayload.length));
        expect(log.contentType.value).toBe(response.headers['content-type']);
        expect(log.statusCode.value).toBe(200);
        expect(log.level.value).toBe('info');
    });

    test('audits public, admin, unmatched, rejected and empty responses by their final status', async () => {
        const responses = [
            [await app.inject('/v1'), 200, 'info', 'OK'],
            [
                await app.inject({ url: '/v1/admin/applications', headers: TEST_ADMIN_HEADERS }),
                200,
                'info',
                'OK',
            ],
            [await app.inject('/missing?token=private-query-value'), 404, 'warn', 'Not Found'],
            [await app.inject('/v1/workspaces'), 401, 'warn', 'Unauthorized'],
            [await app.inject('/test/failed-response'), 500, 'error', 'Internal Server Error'],
            [
                await app.inject({
                    method: 'OPTIONS',
                    url: '/v1/workspaces',
                    headers: {
                        origin: 'https://example.com',
                        'access-control-request-method': 'GET',
                    },
                }),
                204,
                'info',
                'No Content',
            ],
        ] as const;

        for (const [response, statusCode, level, message] of responses) {
            expect(response.statusCode).toBe(statusCode);
            const log = await readResponseLog(response.headers['x-request-id']);
            expect(log.applicationId).toBeNull();
            expect(log.statusCode.value).toBe(statusCode);
            expect(log.level.value).toBe(level);
            expect(log.message.value).toBe(message);
            expect(log.contentLength.value).toBe(BigInt(response.headers['content-length'] ?? 0));
            expect(log.contentType.value).toBe(response.headers['content-type'] ?? 'unknown');
            if (statusCode === 404) expect(log.endpoint.value).toBe('/missing');
        }
        expect(await app.diContainer.cradle.responseLogModel.count()).toBe(responses.length);
    });

    test('audits a file download and HEAD with their declared content lengths', async () => {
        const {
            applicationsRepository,
            workspacesRepository,
            filesRepository,
            storageGeneratorService,
            storageHandlerService,
        } = app.diContainer.cradle;
        const owner = await applicationsRepository.insert(createApplication());
        const headers = await createApplicationTokenHeaders(app, owner.id);
        const workspace = await workspacesRepository.insert(
            owner.id,
            createWorkspace({ applicationId: owner.id.value })
        );
        const content = Buffer.from([0x00, 0x80, 0xff]);
        const file = createFile({
            applicationId: owner.id.value,
            workspaceId: workspace.id.value,
            sizeBytes: BigInt(content.length),
        });
        await filesRepository.insert({ applicationId: owner.id, workspaceId: workspace.id }, file);
        const objectName = storageGeneratorService.generateFinalSystemObjectId(
            file.objectId.value,
            file.id.value
        );
        await storageHandlerService.write(content, objectName, 'objects');

        const download = await app.inject({
            url: `/v1/files/${workspace.id.value}/${file.id.value}?offset=0`,
            headers,
        });
        expect(download.statusCode).toBe(200);
        expect(download.rawPayload).toEqual(content);
        const downloadLog = await readResponseLog(download.headers['x-request-id']);
        expect(downloadLog.workspaceId).toEqual(workspace.id);
        expect(downloadLog.fileId).toEqual(file.id);
        expect(downloadLog.contentLength.value).toBe(BigInt(content.length));

        const head = await app.inject({
            method: 'HEAD',
            url: `/v1/files/${file.id.value}/content`,
            headers,
        });
        expect(head.statusCode).toBe(200);
        expect(head.body).toBe('');
        const headLog = await readResponseLog(head.headers['x-request-id']);
        expect(headLog.method.value).toBe('HEAD');
        expect(headLog.fileId).toEqual(file.id);
        expect(headLog.contentLength.value).toBe(BigInt(content.length));
        expect(headLog.contentType.value).toBe(head.headers['content-type']);
    });

    test('sends the response while its audit insert is still pending', async () => {
        const pending = createBarrier();
        const create = vi
            .spyOn(app.diContainer.cradle.responseLogModel, 'create')
            .mockImplementationOnce(async () => {
                await pending.promise;
                throw new Error('Audit unavailable');
            });
        try {
            const response = await app.inject('/v1');
            expect(response.statusCode).toBe(200);
            expect(create).toHaveBeenCalledOnce();
        } finally {
            pending.release();
            await Promise.allSettled(create.mock.results.map(({ value }) => value));
        }
    });

    test('drains the response audit insert and reload before closing the database', async () => {
        const allowInsert = createBarrier();
        const allowReload = createBarrier();
        const reloadStarted = createBarrier();
        const reloaded = vi.fn();
        const { dbInstance, responseLogModel } = app.diContainer.cradle;
        const closeDatabase = vi.spyOn(dbInstance, 'close');
        const originalCreate = responseLogModel.create.bind(responseLogModel);
        const create = vi
            .spyOn(responseLogModel, 'create')
            .mockImplementationOnce(async (...arguments_) => {
                await allowInsert.promise;
                const row = await originalCreate(...arguments_);
                const originalReload = row.reload.bind(row);
                vi.spyOn(row, 'reload').mockImplementationOnce(async (options) => {
                    reloadStarted.release();
                    await allowReload.promise;
                    const result = await originalReload(options);
                    reloaded();
                    return result;
                });
                return row;
            });

        let closing: Promise<void> | undefined;
        let requestId: unknown;
        try {
            const response = await app.inject('/v1');
            expect(response.statusCode).toBe(200);
            expect(create).toHaveBeenCalledOnce();
            requestId = response.headers['x-request-id'];

            closing = app.close();
            await setImmediate();
            expect(closeDatabase).not.toHaveBeenCalled();
            allowInsert.release();

            await Promise.race([reloadStarted.promise, closing]);
            expect(closeDatabase).not.toHaveBeenCalled();
        } finally {
            allowInsert.release();
            allowReload.release();
            await closing;
        }

        expect(reloaded).toHaveBeenCalledBefore(closeDatabase);
        expect(closeDatabase).toHaveBeenCalledOnce();
        app = await buildTestApp({ database });
        const log = await readResponseLog(requestId);
        expect(log.statusCode.value).toBe(200);
    });
});
