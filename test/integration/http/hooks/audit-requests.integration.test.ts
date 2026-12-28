import { createConnection } from 'node:net';

import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, test, vi } from 'vitest';

import { RequestId } from '../../../../src/domain/value-objects/request-id.vo.ts';
import { createBarrier } from '../../../helpers/concurrency/barrier.helper.ts';
import { ApiTestDatabase } from '../../../helpers/database/database.helper.ts';
import { createApplication } from '../../../helpers/factories/application.helper.ts';
import { createApplicationTokenHeaders } from '../../../helpers/http/api.helper.ts';
import { buildTestApp, TEST_ADMIN_HEADERS } from '../../../helpers/http/app.helper.ts';

describe('Request auditing through the global API lifecycle', () => {
    let app: FastifyInstance;
    let database: ApiTestDatabase;

    beforeAll(async () => {
        database = await ApiTestDatabase.create();
    });
    beforeEach(async () => {
        await database.clear();
        app = await buildTestApp({ database });
    });
    afterEach(async () => {
        vi.useRealTimers();
        vi.restoreAllMocks();
        await app?.close();
    });
    afterAll(async () => {
        await database?.close();
    });

    test('persists sanitized writes, reads and HEAD requests with server correlation IDs', async () => {
        const credential = 'body-credential';
        const { applicationsRepository, requestLogsRepository } = app.diContainer.cradle;
        const owner = await applicationsRepository.insert(createApplication());
        const headers = await createApplicationTokenHeaders(app, owner.id);
        const created = await app.inject({
            method: 'POST',
            url: '/v1/workspaces?access_token=query-credential',
            headers,
            payload: {
                title: 'Documents',
                description: 'Files',
                nested: [{ password: credential }],
            },
        });
        expect(created.statusCode).toBe(200);
        const workspaceId = created.json().id;
        const read = await app.inject({
            method: 'GET',
            url: `/v1/workspaces/${workspaceId}?api_key=query-credential`,
            headers,
        });
        expect(read.statusCode).toBe(200);
        const head = await app.inject({
            method: 'HEAD',
            url: '/v1/files/invalid/content',
            headers,
        });
        expect(head.statusCode).toBe(400);

        for (const [response, method, endpoint] of [
            [created, 'POST', '/v1/workspaces'],
            [read, 'GET', '/v1/workspaces/:workspaceId'],
            [head, 'HEAD', '/v1/files/:fileId/content'],
        ] as const) {
            const requestId = RequestId.from(String(response.headers['x-request-id']));
            const logs = await requestLogsRepository.getAllByRequestIdForAdmin(requestId);
            expect(logs.data).toHaveLength(1);
            const log = logs.data[0]!;
            expect(log.applicationId?.value).toBe(owner.id.value);
            expect(log.method.value).toBe(method);
            expect(log.endpoint.value).toBe(endpoint);
        }

        const rows = await app.diContainer.cradle.requestLogModel.findAll();
        const serialized = JSON.stringify(rows);
        expect(serialized).not.toContain('query-credential');
        expect(serialized).not.toContain('body-credential');
        expect(serialized).not.toContain(headers.authorization);
        const logs = await requestLogsRepository.getAllByRequestIdForAdmin(
            RequestId.from(String(created.headers['x-request-id']))
        );
        const log = logs.data[0]!;
        expect(log.action.value).toBe('Create a workspace');
        expect(log.details.actualEndpoint).toBe('/v1/workspaces');
        expect(log.details.queryParams).toBeNull();
        expect(log.details.body).toBeNull();
    });

    test('records public, unmatched, unauthorized, forbidden and administrator requests once', async () => {
        const publicResponse = await app.inject('/v1');
        const unmatchedResponse = await app.inject('/v1/not-a-route');
        const unauthorizedResponse = await app.inject('/v1/workspaces');
        const adminResponse = await app.inject({
            url: '/v1/admin/applications',
            headers: TEST_ADMIN_HEADERS,
        });
        const forbiddenResponse = await app.inject({
            url: '/v1/workspaces',
            headers: TEST_ADMIN_HEADERS,
        });
        const rootResponse = await app.inject('/');
        const trailingSlashResponse = await app.inject('/v1/not-a-route/');
        const healthResponse = await app.inject('/health/live');
        expect(publicResponse.statusCode).toBe(200);
        expect(unmatchedResponse.statusCode).toBe(404);
        expect(unauthorizedResponse.statusCode).toBe(401);
        expect(adminResponse.statusCode).toBe(200);
        expect(forbiddenResponse.statusCode).toBe(403);
        expect(rootResponse.statusCode).toBe(404);
        expect(trailingSlashResponse.statusCode).toBe(404);
        expect(healthResponse.statusCode).toBe(200);
        const responses = [
            publicResponse,
            unmatchedResponse,
            unauthorizedResponse,
            adminResponse,
            forbiddenResponse,
            rootResponse,
            trailingSlashResponse,
            healthResponse,
        ];
        const { requestLogsRepository, requestLogModel } = app.diContainer.cradle;
        expect(await requestLogModel.count()).toBe(responses.length);
        for (const response of responses) {
            const logs = await requestLogsRepository.getAllByRequestIdForAdmin(
                RequestId.from(String(response.headers['x-request-id']))
            );
            expect(logs.data).toHaveLength(1);
            expect(logs.data[0]!.applicationId).toBeNull();
        }
    });

    test('records parsing failures, body limits and unsupported media types before validation', async () => {
        await app.close();
        app = await buildTestApp({ database, environment: { SERVER_BODY_LIMIT: 64 } });
        const owner =
            await app.diContainer.cradle.applicationsRepository.insert(createApplication());
        const headers = await createApplicationTokenHeaders(app, owner.id);
        for (const [payload, contentType, statusCode] of [
            ['{"broken":', 'application/json', 400],
            [JSON.stringify({ title: 'x'.repeat(100) }), 'application/json', 413],
            ['<workspace/>', 'application/xml', 415],
        ] as const) {
            const response = await app.inject({
                method: 'POST',
                url: '/v1/workspaces',
                headers: { ...headers, 'content-type': contentType },
                payload,
            });
            expect(response.statusCode).toBe(statusCode);
            const logs =
                await app.diContainer.cradle.requestLogsRepository.getAllByRequestIdForAdmin(
                    RequestId.from(String(response.headers['x-request-id']))
                );
            expect(logs.data).toHaveLength(1);
            expect(logs.data[0]!.applicationId).toEqual(owner.id);
            expect(logs.data[0]!.details.body).toBeNull();
        }
    });

    test('records CORS preflights and rate-limit rejections that bypass the request DI hook', async () => {
        await app.close();
        app = await buildTestApp({
            database,
            environment: { CORS_ORIGINS: '*', RATE_LIMIT_MAX: 1 },
        });
        const preflight = await app.inject({
            method: 'OPTIONS',
            url: '/v1/workspaces',
            headers: {
                origin: 'https://example.com',
                'access-control-request-method': 'POST',
            },
        });
        const allowed = await app.inject('/v1/not-a-route');
        const rejected = await app.inject('/v1/not-a-route');
        expect(preflight.statusCode).toBe(204);
        expect(allowed.statusCode).toBe(404);
        expect(rejected.statusCode).toBe(429);
        const { requestLogsRepository, requestLogModel } = app.diContainer.cradle;
        expect(await requestLogModel.count()).toBe(3);
        for (const response of [preflight, allowed, rejected]) {
            const logs = await requestLogsRepository.getAllByRequestIdForAdmin(
                RequestId.from(String(response.headers['x-request-id']))
            );
            expect(logs.data).toHaveLength(1);
            expect(logs.data[0]!.applicationId).toBeNull();
        }
    });

    test.each(['TRACE', 'QUERY'] as const)('records unmatched %s requests', async (method) => {
        const response = await app.inject({ method, url: '/v1/not-a-route' });
        expect(response.statusCode).toBe(method === 'QUERY' ? 400 : 404);
        const logs = await app.diContainer.cradle.requestLogsRepository.getAllByRequestIdForAdmin(
            RequestId.from(String(response.headers['x-request-id']))
        );
        expect(logs.data).toHaveLength(1);
        expect(logs.data[0]!.method.value).toBe(method);
        expect(logs.data[0]!.endpoint.value).toBe('*');
    });

    test('continues executing the operation when the audit insert fails', async () => {
        const owner =
            await app.diContainer.cradle.applicationsRepository.insert(createApplication());
        const headers = await createApplicationTokenHeaders(app, owner.id);
        vi.spyOn(app.diContainer.cradle.requestLogModel, 'create').mockRejectedValueOnce(
            new Error('Audit unavailable')
        );

        const response = await app.inject({
            method: 'POST',
            url: '/v1/workspaces',
            headers,
            payload: { title: 'Documents', description: 'Files' },
        });

        expect(response.statusCode).toBe(200);
        expect(await app.diContainer.cradle.workspacesRepository.listAll(owner.id)).toHaveLength(1);
        expect(await app.diContainer.cradle.requestLogModel.count()).toBe(0);
    });

    test('caps pending writes across both logs and drains them before closing the database', async () => {
        // ARRANGE
        const stalled = createBarrier();
        const { requestLogModel, responseLogModel, dbInstance } = app.diContainer.cradle;
        const close = vi.spyOn(dbInstance, 'close');
        const requests = vi.spyOn(requestLogModel, 'create').mockImplementation(async () => {
            await stalled.promise;
            throw new Error('Unavailable');
        });
        const responses = vi.spyOn(responseLogModel, 'create').mockImplementation(async () => {
            await stalled.promise;
            throw new Error('Unavailable');
        });
        let closing: Promise<void> | undefined;
        try {
            // ACT
            const probes = await Promise.all(
                Array.from({ length: 20 }, () => app.inject('/health/live'))
            );
            closing = app.close();
            await new Promise<void>((resolve) => setImmediate(resolve));

            // ASSERT
            expect(probes.every((response) => response.statusCode === 200)).toBe(true);
            expect(requests.mock.calls.length + responses.mock.calls.length).toBe(32);
            expect(app.auditStats.dropped).toBe(8);
            expect(close).not.toHaveBeenCalled();
        } finally {
            stalled.release();
            await closing;
        }
        expect(app.auditStats.failed).toBe(32);
        expect(close).toHaveBeenCalledOnce();
    });

    test('bounds the audit wait across the full request lifecycle when persistence stalls', async () => {
        const stalled = createBarrier();
        const started = createBarrier();
        const create = vi
            .spyOn(app.diContainer.cradle.requestLogModel, 'create')
            .mockImplementationOnce(async () => {
                started.release();
                await stalled.promise;
                throw new Error('Late audit failure');
            });
        vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
        try {
            const completed = vi.fn();
            const pending = app.inject('/v1').then((response) => {
                completed();
                return response;
            });
            await started.promise;
            await vi.advanceTimersByTimeAsync(249);
            expect(completed).not.toHaveBeenCalled();
            await vi.advanceTimersByTimeAsync(1);
            const response = await pending;
            expect(response.statusCode).toBe(200);
            expect(create).toHaveBeenCalledOnce();
        } finally {
            stalled.release();
            await vi.advanceTimersByTimeAsync(0);
            vi.useRealTimers();
        }
    });

    test.each(['/health/live', '/health/ready'] as const)(
        '%s preserves its two-second deadline while audit persistence remains pending',
        async (endpoint) => {
            const audit = createBarrier();
            const database = createBarrier();
            const healthStarted = createBarrier();
            const { requestLogModel, databaseHealthCheck, objectsHealthCheck, stagingHealthCheck } =
                app.diContainer.cradle;
            const create = vi.spyOn(requestLogModel, 'create').mockImplementationOnce(async () => {
                await audit.promise;
                throw new Error('Late audit failure');
            });
            const check = vi.spyOn(databaseHealthCheck, 'check').mockImplementationOnce(() => {
                healthStarted.release();
                return database.promise;
            });
            vi.spyOn(objectsHealthCheck, 'check').mockImplementation(() => Promise.resolve());
            vi.spyOn(stagingHealthCheck, 'check').mockImplementation(() => Promise.resolve());
            vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
            try {
                const completed = vi.fn();
                const pending = app.inject(endpoint).then((response) => {
                    completed();
                    return response;
                });
                // The handler must start without advancing an audit timeout first.
                await healthStarted.promise;
                expect(create).toHaveBeenCalledOnce();
                await vi.advanceTimersByTimeAsync(1999);
                expect(completed).not.toHaveBeenCalled();
                await vi.advanceTimersByTimeAsync(1);
                const response = await pending;
                expect(response.statusCode).toBe(endpoint === '/health/live' ? 200 : 503);
                expect(response.json()).toMatchObject({
                    status: 'degraded',
                    components: { database: { status: 'unhealthy' } },
                });
                expect(create).toHaveBeenCalledOnce();
                expect(check).toHaveBeenCalledOnce();
            } finally {
                audit.release();
                database.release();
                await vi.advanceTimersByTimeAsync(0);
                vi.useRealTimers();
            }
        }
    );

    test.each(['abort', 'timeout'] as const)(
        'records a request interrupted by %s before its body is parsed',
        async (interruption) => {
            await app.close();
            const received = createBarrier();
            const audited = createBarrier();
            let requestId!: string;
            app = await buildTestApp({
                database,
                serverOptions: { connectionTimeout: interruption === 'timeout' ? 200 : 1000 },
                routes: async (fastify) => {
                    fastify.addHook('onRequest', async (request) => {
                        requestId = request.id;
                        received.release();
                    });
                    fastify.addHook('onRequestAbort', async (_request) => {
                        if (interruption === 'abort') audited.release();
                    });
                    fastify.addHook('onTimeout', async () => {
                        if (interruption === 'timeout') audited.release();
                    });
                    fastify.post('/audit/interrupted', async () => ({ ok: true }));
                },
            });
            const address = new URL(await app.listen({ host: '127.0.0.1', port: 0 }));
            expect(app.server.timeout).toBe(interruption === 'timeout' ? 200 : 1000);
            const socket = createConnection({ host: address.hostname, port: Number(address.port) });
            socket.on('error', vi.fn());
            try {
                socket.write(
                    'POST /audit/interrupted HTTP/1.1\r\nHost: localhost\r\nContent-Type: application/json\r\nContent-Length: 100\r\n\r\n{'
                );
                await received.promise;
                if (interruption === 'abort') socket.destroy();
                await audited.promise;
                const logs =
                    await app.diContainer.cradle.requestLogsRepository.getAllByRequestIdForAdmin(
                        RequestId.from(requestId)
                    );
                expect(logs.data).toHaveLength(1);
                expect(logs.data[0]!.applicationId).toBeNull();
                expect(logs.data[0]!.details.body).toBeNull();
                expect(logs.data[0]!.endpoint.value).toBe('/audit/interrupted');
            } finally {
                socket.destroy();
            }
        }
    );
});
