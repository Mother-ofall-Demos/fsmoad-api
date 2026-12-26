import type { FastifyInstance } from 'fastify';
import { afterAll, afterEach, beforeAll, beforeEach } from 'vitest';

import { ApiTestDatabase } from '../database/database.helper.ts';
import { buildTestApp, type TestAppOptions } from './app.helper.ts';

/** Give each endpoint suite a private schema and each case a fresh application. */
export function useApiApp(options: Omit<TestAppOptions, 'database'> = {}) {
    let database: ApiTestDatabase;
    let app: FastifyInstance;

    beforeAll(async () => {
        database = await ApiTestDatabase.create();
    });
    beforeEach(async () => {
        await database.clear();
        app = await buildTestApp({ database, ...options });
    });
    afterEach(async () => {
        await app?.close();
    });
    afterAll(async () => {
        await database?.close();
    });

    return () => app;
}
