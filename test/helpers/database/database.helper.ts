import { randomUUID } from 'node:crypto';
import { readdir, readFile } from 'node:fs/promises';

import { parse } from 'dotenv';
import { type Options, QueryTypes, Sequelize } from 'sequelize';

import { UTC_DATABASE_OFFSET } from '../../../src/config/utc.config.ts';

async function readTestEnvironment(): Promise<Record<string, string>> {
    try {
        return parse(await readFile(new URL('../../../.env.test', import.meta.url), 'utf8'));
    } catch (error) {
        if (error instanceof Error && 'code' in error && error.code === 'ENOENT') return {};
        throw error;
    }
}

/** Test database lifecycle only; data setup and assertions use the production repositories. */
export class ApiTestDatabase {
    private readonly schema = `files_api_test_${randomUUID().replaceAll('-', '')}`;
    private readonly databaseUrl: string;
    private readonly database: Sequelize;
    private readonly isolationLevel?: Options['isolationLevel'];
    private schemaCreated = false;

    private constructor(databaseUrl: string, isolationLevel?: Options['isolationLevel']) {
        const url = new URL(databaseUrl);
        if (
            !['postgres:', 'postgresql:'].includes(url.protocol) ||
            !/test/i.test(decodeURIComponent(url.pathname.slice(1)))
        ) {
            throw new Error(
                'APPLICATIONS_TEST_DATABASE_URL must name a dedicated PostgreSQL test database'
            );
        }
        this.databaseUrl = databaseUrl;
        this.isolationLevel = isolationLevel;
        this.database = this.createConnection();
    }

    public static async create({
        throughMigration,
        isolationLevel,
    }: {
        throughMigration?: string;
        isolationLevel?: Options['isolationLevel'];
    } = {}): Promise<ApiTestDatabase> {
        const environment = await readTestEnvironment();
        const databaseUrl =
            process.env.APPLICATIONS_TEST_DATABASE_URL ??
            environment.APPLICATIONS_TEST_DATABASE_URL;
        if (!databaseUrl) {
            throw new Error(
                'Set APPLICATIONS_TEST_DATABASE_URL or copy .env.test.example to .env.test, then run npm run db:test:up'
            );
        }
        const testDatabase = new ApiTestDatabase(databaseUrl, isolationLevel);
        try {
            await testDatabase.database.createSchema(testDatabase.schema, {});
            testDatabase.schemaCreated = true;
            const directory = new URL(
                '../../../src/infrastructure/db/migrations/',
                import.meta.url
            );
            const files = await readdir(directory);
            const migrations = files.filter((file) => file.endsWith('.ts')).toSorted();
            if (throughMigration !== undefined && !migrations.includes(throughMigration)) {
                throw new Error(`Unknown test database migration: ${throughMigration}`);
            }
            for (const filename of migrations) {
                const migration = await import(new URL(filename, directory).href);
                await migration.up(testDatabase.database.getQueryInterface());
                if (filename === throughMigration) break;
            }
            return testDatabase;
        } catch (error) {
            await testDatabase.close();
            throw error;
        }
    }

    /** Callers own this real pool and must close it (the app registers a DI disposer). */
    public createConnection(): Sequelize {
        return new Sequelize(this.databaseUrl, {
            logging: false,
            timezone: UTC_DATABASE_OFFSET,
            isolationLevel: this.isolationLevel,
            // All pools use the private schema, with no fallback to public application tables.
            dialectOptions: {
                options: `-c search_path=${this.schema} -c timezone=UTC -c statement_timeout=10000`,
            },
            pool: { min: 0, max: 3, acquire: 10_000 },
        });
    }

    public async clear(): Promise<void> {
        const tables = await this.database.query<{ tableName: string }>(
            `SELECT format('%I.%I', schemaname, tablename) AS "tableName"
             FROM pg_tables WHERE schemaname = :schema`,
            { replacements: { schema: this.schema }, type: QueryTypes.SELECT }
        );
        if (tables.length === 0) return;

        const tableNames = tables.map(({ tableName }) => tableName);
        // Truncate the private schema's tables together without cascading into other schemas.
        await this.database.query(`TRUNCATE TABLE ${tableNames.join(', ')} RESTART IDENTITY`);
    }

    public async close(): Promise<void> {
        try {
            if (this.schemaCreated) {
                await this.database.dropSchema(this.schema, {});
                this.schemaCreated = false;
            }
        } finally {
            await this.database.close();
        }
    }
}
