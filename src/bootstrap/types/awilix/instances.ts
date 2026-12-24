import type { FastifyBaseLogger } from 'fastify';
import type { Sequelize } from 'sequelize';

import type { EnvironmentConfig } from '../../../config/environment.config.ts';
import type { AppConfig } from '../../../config/index.config.ts';
import type { DbTransactionContext } from '../../../infrastructure/db/shared/db-transaction-context.ts';

export interface InstancesCradle {
    appConfig: AppConfig;
    environment: EnvironmentConfig;
    logger: FastifyBaseLogger;
    dbInstance: Sequelize;
    dbTransactionContext: DbTransactionContext | null;
}

declare module '@fastify/awilix' {
    interface Cradle extends InstancesCradle {}

    interface RequestCradle {
        requestId: string;
    }
}
