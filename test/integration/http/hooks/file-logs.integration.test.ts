import { mkdir, mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { buffer } from 'node:stream/consumers';

import { describe, expect, test, vi } from 'vitest';

import { ApiTestDatabase } from '../../../helpers/database/database.helper.ts';
import { buildTestApp } from '../../../helpers/http/app.helper.ts';

describe('file logging through the API and storage engine', () => {
    test('records all access, global errors, and storage severity files through Fastify', async ({
        onTestFinished,
    }) => {
        const directory = await mkdtemp(path.join(tmpdir(), 'fsmoad-api-log-files-'));
        onTestFinished(() => rm(directory, { recursive: true, force: true }));
        const database = await ApiTestDatabase.create();
        onTestFinished(() => database.close());
        const app = await buildTestApp({
            database,
            serverOptions: { logger: undefined },
            environment: { LOG_DIRECTORY: directory, LOG_LEVEL: 'silent' },
            routes: async (routes) => {
                routes.get('/file-logs/failure', async () => {
                    throw new Error('test server failure');
                });
            },
        });
        onTestFinished(() => app.close());

        const documentation = await app.inject('/documentation/json?token=private-query');
        const failed = await app.inject('/file-logs/failure');
        const missing = await app.inject('/missing');
        expect(documentation.statusCode).toBe(200);
        expect(failed.statusCode).toBe(500);
        expect(missing.statusCode).toBe(404);

        const { storageHandlerService, appConfig, diskSpaceService, objectsHealthCheck } =
            app.diContainer.cradle;
        const objectName =
            '550e8400-e29b-41d4-a716-446655440000_018fe618-6036-7e30-832a-fc1f45d61d7d';
        const content = Buffer.from('private file contents');
        await storageHandlerService.write(content, objectName, 'objects');
        expect(await storageHandlerService.read(objectName, 'objects')).toEqual(content);
        const stream = await storageHandlerService.readRange(objectName, 'objects', {
            initialByte: 0n,
            lastByte: 6n,
        });
        expect(await buffer(stream)).toEqual(content.subarray(0, 7));
        await expect(
            storageHandlerService.write(content, objectName, 'objects')
        ).rejects.toMatchObject({ code: 'EEXIST' });
        await diskSpaceService.getAvailableDiskSpace();
        await objectsHealthCheck.check();
        await storageHandlerService.remove(objectName, 'objects');
        await mkdir(path.join(appConfig.storage.path, 'objects', '55', '0e', objectName));
        await expect(storageHandlerService.read(objectName, 'objects')).rejects.toMatchObject({
            code: 'EISDIR',
        });
        await app.close();

        const records = async (filename: string) => {
            const text = await readFile(path.join(directory, filename), 'utf8');
            return text
                .trim()
                .split('\n')
                .map((line) => JSON.parse(line));
        };
        // Fastify's configured logger writes through its asynchronous worker transport.
        await vi.waitFor(
            async () => {
                const access = await records('access.log');
                expect(access.filter((record) => record.msg === 'request completed')).toHaveLength(
                    3
                );
                expect(access).toContainEqual(
                    expect.objectContaining({
                        requestId: documentation.headers['x-request-id'],
                        req: expect.objectContaining({ method: 'GET', url: '/documentation/json' }),
                        res: { statusCode: 200 },
                        responseTime: expect.any(Number),
                    })
                );
                const info = await records('storage/info.log');
                expect(info.map((record) => record.operation)).toEqual([
                    'write',
                    'read',
                    'readRange',
                    'getAvailableDiskSpace',
                    'healthCheck',
                    'remove',
                ]);
                const warnings = await records('storage/warn.log');
                expect(warnings).toHaveLength(1);
                expect(warnings[0]).toMatchObject({ operation: 'write', err: { code: 'EEXIST' } });
                const storageErrors = await records('storage/errors.log');
                expect(storageErrors).toHaveLength(1);
                expect(storageErrors[0]).toMatchObject({
                    operation: 'read',
                    err: { code: 'EISDIR' },
                });
                const errors = await records('errors.log');
                expect(errors).toHaveLength(2);
                expect(errors).toContainEqual(
                    expect.objectContaining({
                        msg: 'Request failed',
                        err: expect.objectContaining({ message: 'test server failure' }),
                    })
                );
                expect(errors).toContainEqual(storageErrors[0]);
                for (const filename of [
                    'access.log',
                    'errors.log',
                    'storage/info.log',
                    'storage/warn.log',
                    'storage/errors.log',
                ]) {
                    const text = await readFile(path.join(directory, filename), 'utf8');
                    expect(text).not.toContain('private-query');
                    expect(text).not.toContain('private file contents');
                }
            },
            { timeout: 5000 }
        );
    });
});
