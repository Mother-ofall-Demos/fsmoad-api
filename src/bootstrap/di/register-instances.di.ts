import type { Cradle } from '@fastify/awilix';
import { asFunction, asValue, type AwilixContainer, Lifetime } from 'awilix';
import type { FastifyInstance } from 'fastify';

import { AppConfig } from '../../config/index.config.ts';
import { UTC_DATABASE_OFFSET, UTC_POSTGRES_OPTIONS } from '../../config/utc.config.ts';
import { createDatabase } from '../../infrastructure/db/database.ts';

export function registerInstances(container: AwilixContainer<Cradle>, app: FastifyInstance): void {
    container.register({
        appConfig: asValue(new AppConfig(app.environment)),
        environment: asValue(app.environment),
        logger: asValue(app.log),
        dbTransactionContext: asValue(null),
        dbInstance: asFunction(
            ({ environment, logger }: Cradle) =>
                createDatabase({
                    host: environment.POSTGRES_HOST,
                    port: environment.POSTGRES_PORT,
                    database: environment.POSTGRES_DB,
                    username: environment.POSTGRES_USER,
                    password: environment.POSTGRES_PASSWORD,
                    timezone: UTC_DATABASE_OFFSET,
                    dialectOptions: { options: UTC_POSTGRES_OPTIONS },
                    logging:
                        environment.NODE_ENV !== 'production' && environment.DB_LOGGING
                            ? (sql) => logger.debug({ sql }, 'Database query')
                            : false,
                }),
            { lifetime: Lifetime.SINGLETON }
        ).disposer((database) => database.close()),
    });
}
