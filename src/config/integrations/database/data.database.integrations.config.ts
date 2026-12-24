import { config as loadEnvironment } from 'dotenv';

import { postgresCredentialsSchema } from '../../postgres-credentials.config.ts';
import { UTC_DATABASE_OFFSET, UTC_POSTGRES_OPTIONS } from '../../utc.config.ts';

// Load .env before creating the default instance so the CLI and application read the same settings.
loadEnvironment();

export class DataConfig {
    // Apply UTC to Sequelize's date handling and to each PostgreSQL connection's session.
    public readonly timezone = UTC_DATABASE_OFFSET;
    public readonly dialectOptions = { options: UTC_POSTGRES_OPTIONS };
    public readonly dialect: string;
    public readonly logging: boolean;
    public readonly migrationStorage: string;
    public readonly migrationStorageTableName: string;
    public readonly seederStorage: string;
    public readonly seederStorageTableName: string;
    public readonly host: string;
    public readonly port: number;
    public readonly username: string;
    public readonly password: string;
    public readonly database: string;

    constructor() {
        const credentials = postgresCredentialsSchema.parse(process.env);
        this.dialect = process.env.DB_DIALECT || 'postgres';
        // The comparison already returns false unless logging is explicitly enabled.
        this.logging = process.env.DB_LOGGING === 'true';
        // Keep migration and seeder histories configurable for both application and CLI consumers.
        this.migrationStorage = process.env.DB_MIGRATION_STORAGE || 'sequelize';
        this.migrationStorageTableName =
            process.env.DB_MIGRATION_STORAGE_TABLE_NAME || 'sequelize_migrations';
        this.seederStorage = process.env.DB_SEEDER_STORAGE || 'sequelize';
        this.seederStorageTableName =
            process.env.DB_SEEDER_STORAGE_TABLE_NAME || 'sequelize_seeders';
        // Keep local connection defaults aligned with this project's .env.example and Docker setup.
        this.host = process.env.POSTGRES_HOST || 'localhost';
        this.port = Number(process.env.POSTGRES_PORT) || 5432;
        this.username = process.env.POSTGRES_USER || 'files_api';
        this.password = credentials.POSTGRES_PASSWORD;
        this.database = process.env.POSTGRES_DB || 'files_api';
    }
}

// The CLI loads this default export; application configuration uses the class above.
export default new DataConfig();
