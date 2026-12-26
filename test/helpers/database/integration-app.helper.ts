import type { FastifyInstance } from 'fastify';
import type { Options } from 'sequelize';
import type { TestContext } from 'vitest';

import { buildTestApp, type TestAppOptions } from '../http/app.helper.ts';
import { ApiTestDatabase } from './database.helper.ts';

type ApplicationOptions = Pick<TestAppOptions, 'environment' | 'serverOptions'>;

/** Own the private schema, real application pools, and temporary storage for one integration case. */
export async function createIntegrationApp(
    context: TestContext,
    {
        throughMigration,
        isolationLevel,
        ...options
    }: ApplicationOptions & {
        throughMigration?: string;
        isolationLevel?: Options['isolationLevel'];
    } = {}
) {
    const database = await ApiTestDatabase.create({ throughMigration, isolationLevel });
    const applications: FastifyInstance[] = [];
    context.onTestFinished(async () => {
        const closed = await Promise.allSettled(applications.map((app) => app.close()));
        await database.close();
        const errors = closed.filter((result) => result.status === 'rejected');
        if (errors.length > 0) {
            throw new AggregateError(
                errors.map((result) => result.reason),
                'Application cleanup failed'
            );
        }
    });

    async function createApp(overrides: ApplicationOptions = {}) {
        const app = await buildTestApp({
            database,
            ...options,
            ...overrides,
            environment: { ...options.environment, ...overrides.environment },
        });
        applications.push(app);
        return app;
    }

    return { database, app: await createApp(), createApp };
}
