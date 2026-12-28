import { mkdir, readdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

import { describe, expect, test } from 'vitest';

import { down as dropApplications } from '../../../src/infrastructure/db/migrations/0001-applications.ts';
import { pruneAuditLogs } from '../../../src/infrastructure/db/repositories/auditing/prune-audit-logs.ts';
import { ApiTestDatabase } from '../../helpers/database/database.helper.ts';
import { createIntegrationApp } from '../../helpers/database/integration-app.helper.ts';
import { createApiFile } from '../../helpers/fixtures/api.helper.ts';
import { buildTestApp, TEST_ADMIN_HEADERS } from '../../helpers/http/app.helper.ts';

describe('Production safeguards', () => {
    test('previews and prunes both audit tables, preserving rows on the cutoff', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { dbInstance, requestLogModel, responseLogModel } = app.diContainer.cradle;
        const old = await app.inject('/v1');
        const recent = await app.inject('/v1');
        await app.drainResponseAudits();
        const cutoff = new Date('2026-01-01T00:00:00Z');
        for (const [response, timestamp] of [
            [old, new Date(cutoff.getTime() - 1)],
            [recent, cutoff],
        ] as const) {
            const where = { requestId: String(response.headers['x-request-id']) };
            await requestLogModel.update({ timestamp }, { where });
            await responseLogModel.update({ timestamp }, { where });
        }

        // ACT
        const preview = await pruneAuditLogs(dbInstance, cutoff, false);
        const applied = await pruneAuditLogs(dbInstance, cutoff, true);
        const repeated = await pruneAuditLogs(dbInstance, cutoff, true);

        // ASSERT
        expect(preview).toEqual({ requestLogs: 1, responseLogs: 1 });
        expect(applied).toEqual(preview);
        expect(repeated).toEqual({ requestLogs: 0, responseLogs: 0 });
        expect(await requestLogModel.count()).toBe(1);
        expect(await responseLogModel.count()).toBe(1);
    });

    test('limits before authentication and shares each budget across its routes', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: {
                RATE_LIMIT_MAX: 1,
                ADMIN_RATE_LIMIT_MAX: 2,
                HEALTH_RATE_LIMIT_MAX: 1,
                RATE_LIMIT_WINDOW_MS: 60_000,
            },
        });

        // ACT
        const unauthorized = await app.inject('/v1/workspaces');
        const workspace = await app.inject('/v1/workspaces');
        const file = await app.inject('/v1/files');
        const admin = await app.inject('/v1/admin/applications');
        const authorized = await app.inject({
            url: '/v1/admin/applications',
            headers: TEST_ADMIN_HEADERS,
        });
        const adminLimit = await app.inject('/v1/admin/storage');
        const live = await app.inject('/health/live');
        const ready = await app.inject('/health/ready');

        // ASSERT
        expect(unauthorized.statusCode).toBe(401);
        expect(admin.statusCode).toBe(401);
        expect(authorized.statusCode).toBe(200);
        expect(live.statusCode).toBe(200);
        for (const response of [workspace, file, adminLimit, ready]) {
            expect(response.statusCode).toBe(429);
            expect(Number(response.headers['retry-after'])).toBeGreaterThan(0);
            expect(response.headers['www-authenticate']).toBeUndefined();
            expect(response.json()).toMatchObject({ statusCode: 429 });
        }
        expect(app.swagger()).toMatchObject({
            paths: {
                '/v1/workspaces': {
                    get: { responses: { 429: { headers: { 'Retry-After': expect.any(Object) } } } },
                },
                '/health/ready': {
                    get: { responses: { 429: { headers: { 'Retry-After': expect.any(Object) } } } },
                },
                '/v1/admin/applications': {
                    get: { responses: { 429: { headers: { 'Retry-After': expect.any(Object) } } } },
                },
            },
        });
    });

    test('forces active content to download on GET and HEAD even with an inline request', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context);
        const { file, headers } = await createApiFile(
            app,
            {
                mimeType: 'text/html',
                extension: 'html',
            },
            Buffer.from('<html>untrusted</html>')
        );
        const url = `/v1/files/${file.id.value}/content?disposition=inline`;

        // ACT
        const get = await app.inject({ url, headers });
        const head = await app.inject({ method: 'HEAD', url, headers });

        // ASSERT
        for (const response of [get, head]) {
            expect(response.statusCode).toBe(200);
            expect(response.headers['content-disposition']).toMatch(/^attachment;/);
            expect(response.headers['x-content-type-options']).toBe('nosniff');
        }
    });

    test('fails production readiness and prevents writes to an unmounted storage path', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            environment: {
                NODE_ENV: 'production',
                ADMIN_AUTH_TOKEN: 'production-fixture-token',
                POSTGRES_PASSWORD: 'production-fixture-password',
            },
        });
        const { storageHandlerService, storageGeneratorService } = app.diContainer.cradle;
        const root = app.environment.STORAGE_PATH;
        const object = storageGeneratorService.generateFinalSystemObjectId(
            storageGeneratorService.generateObjectId(),
            storageGeneratorService.generateObjectId()
        );

        // ACT
        const missing = await app.inject('/health/ready');

        // ASSERT
        expect(missing.statusCode).toBe(503);
        expect(missing.json().components.storage).toEqual({
            objects: { status: 'unhealthy' },
            staging: { status: 'unhealthy' },
        });
        await expect(
            storageHandlerService.write(Buffer.from('payload'), object, 'objects')
        ).rejects.toThrow();
        expect(await readdir(root)).toEqual([]);
        await mkdir(path.join(root, 'objects'));
        await writeFile(path.join(root, '.fsmoad-storage'), '');
        const mounted = await app.inject('/health/ready');
        expect(mounted.statusCode).toBe(200);
        await storageHandlerService.write(Buffer.from('payload'), object, 'objects');
        expect(await storageHandlerService.read(object, 'objects')).toEqual(Buffer.from('payload'));
    });

    test('reports an older database as unready even when PostgreSQL accepts connections', async (context) => {
        // ARRANGE
        const { app } = await createIntegrationApp(context, {
            throughMigration: '0009-pending-object-deletions.ts',
        });
        await app.diContainer.cradle.dbInstance.authenticate();

        // ACT
        const ready = await app.inject('/health/ready');

        // ASSERT
        expect(ready.statusCode).toBe(503);
        expect(ready.json().components.database.status).toBe('unhealthy');
    });

    test('rejects a completely empty database schema', async (context) => {
        // ARRANGE
        const database = await ApiTestDatabase.create({ throughMigration: '0001-applications.ts' });
        context.onTestFinished(() => database.close());
        const connection = database.createConnection();
        try {
            await dropApplications(connection.getQueryInterface());
        } finally {
            await connection.close();
        }
        const app = await buildTestApp({ database });
        context.onTestFinished(() => app.close());

        // ACT
        const ready = await app.inject('/health/ready');

        // ASSERT
        expect(ready.statusCode).toBe(503);
        expect(ready.json().components.database.status).toBe('unhealthy');
    });
});
