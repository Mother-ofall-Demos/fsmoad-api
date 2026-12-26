import { mkdtemp, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import path from 'node:path';

import { asFunction } from 'awilix';
import type { FastifyInstance, FastifyPluginAsync, FastifyServerOptions } from 'fastify';

import { buildApp } from '../../../src/build-app.ts';
import type { ApiTestDatabase } from '../database/database.helper.ts';

export const TEST_ADMIN_HEADERS = { authorization: 'Bearer test-admin-token' };

export interface TestAppOptions {
    database?: ApiTestDatabase;
    environment?: Record<string, unknown>;
    serverOptions?: FastifyServerOptions;
    routes?: FastifyPluginAsync;
}

/** Shared real application builder for endpoint and HTTP infrastructure tests. */
export async function buildTestApp({
    database,
    environment = {},
    serverOptions = {},
    routes,
}: TestAppOptions = {}): Promise<FastifyInstance> {
    const storagePath = await mkdtemp(path.join(tmpdir(), 'fsmoad-api-storage-test-'));
    const removeStorage = () => rm(storagePath, { recursive: true, force: true });
    let app: FastifyInstance | undefined;

    try {
        app = buildApp(
            { logger: false, ...serverOptions },
            {
                environment: {
                    env: false,
                    dotenv: false,
                    data: {
                        NODE_ENV: 'test',
                        ADMIN_AUTH_TOKEN: 'test-admin-token',
                        SWAGGER_ENABLED: true,
                        STORAGE_PATH: storagePath,
                        STORAGE_QUOTA: '65536',
                        UNDER_PRESSURE_MAX_EVENT_LOOP_DELAY: 0,
                        UNDER_PRESSURE_MAX_EVENT_LOOP_UTILIZATION: 0,
                        ...environment,
                    },
                },
                overrides(container) {
                    container.register({
                        dbInstance: asFunction(() => {
                            if (!database) {
                                throw new Error(
                                    'Pass a test database to buildTestApp for SQL access'
                                );
                            }
                            return database.createConnection();
                        })
                            .singleton()
                            .disposer((connection) => connection.close()),
                    });
                },
            }
        );
        app.addHook('onClose', removeStorage);
        // Queue fixture routes after infrastructure plugins, before booting the application.
        if (routes) app.register(routes);
        await app.ready();
        return app;
    } catch (error) {
        await (app ? app.close() : removeStorage());
        throw error;
    }
}

/** End the real application pool to exercise connection failures without replacing adapters. */
export async function disconnectTestDatabase(app: FastifyInstance): Promise<void> {
    await app.diContainer.cradle.dbInstance.close();
}
