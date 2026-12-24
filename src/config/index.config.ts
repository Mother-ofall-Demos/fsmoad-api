import { ApplicationDataConfig } from './application.config.ts';
import type { EnvironmentConfig } from './environment.config.ts';
import { ServerConfig } from './server.config.ts';
import { StorageConfig } from './storage.config.ts';

type NODE_ENVIRONMENT = 'development' | 'production' | 'test';

export class AppConfig {
    public readonly NODE_ENV: NODE_ENVIRONMENT;
    public readonly details: ApplicationDataConfig;
    public readonly server: ServerConfig;
    public readonly storage: StorageConfig;

    // DI constructs this only after the environment plugin validates and defaults settings with Zod.
    constructor(environment: EnvironmentConfig) {
        this.NODE_ENV = environment.NODE_ENV;
        this.details = new ApplicationDataConfig(environment);
        this.server = new ServerConfig(environment);
        this.storage = new StorageConfig(environment);
    }
}
