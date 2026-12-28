import path from 'node:path';

import type { Cradle } from '@fastify/awilix';
import { asClass, asFunction, asValue, type AwilixContainer, Lifetime } from 'awilix';

import { AuthenticateApplicationTokenService } from '../../application/services/authenticate-application-token/authenticate-application-token.service.ts';
import { LiveHealthService } from '../../application/services/health/live-health.service.ts';
import { ReadyHealthService } from '../../application/services/health/ready-health.service.ts';
import { StorageGeneratorService } from '../../application/services/storage/generator.service.ts';
import { SystemQuotaService } from '../../application/services/system-quota/system-quota.service.ts';
import { UploadCreationLimiter } from '../../application/services/uploads/upload-creation-limiter.ts';
import { STORAGE_ENGINE_OBJECTS_DIRECTORY } from '../../domain/constants/storage-engine/handler.constants.ts';
import { SequelizeHealthCheckService } from '../../infrastructure/db/health/sequelize-health-check.service.ts';
import { SequelizeStorageLockService } from '../../infrastructure/db/locks/sequelize-storage-lock.service.ts';
import type { DbTransactionContext } from '../../infrastructure/db/shared/db-transaction-context.ts';
import { SequelizeDbTransaction } from '../../infrastructure/db/shared/sequelize-db-transaction.ts';
import { ApplicationTokenService } from '../../infrastructure/runtime/identity/application-token.service.ts';
import { CryptoIdGeneratorService } from '../../infrastructure/runtime/identity/crypto-id-generator.service.ts';
import { Semaphore } from '../../infrastructure/runtime/locks/concurrency/semaphore.service.ts';
import { UploadSessionsLockService } from '../../infrastructure/runtime/locks/upload-sessions-lock.service.ts';
import { CryptoDigitsGeneratorService } from '../../infrastructure/runtime/naming/crypto-digits-generator.service.ts';
import { FileNameService } from '../../infrastructure/runtime/naming/file-name.service.ts';
import { NameGeneratorService } from '../../infrastructure/runtime/naming/name-generator.service.ts';
import { SlugGeneratorService } from '../../infrastructure/runtime/naming/slug-generator.service.ts';
import { UtcDateService } from '../../infrastructure/runtime/time/utc-date.service.ts';
import { LocalDirectoryHealthCheckService } from '../../infrastructure/storage/local/local-directory-health-check.service.ts';
import { LocalDiskSpaceService } from '../../infrastructure/storage/local/local-disk-space.service.ts';
import { LocalStorageEngineService } from '../../infrastructure/storage/local/local-storage-engine.service.ts';
import {
    withDiskSpaceLogging,
    withStorageHealthLogging,
    withStorageLogging,
} from '../../infrastructure/telemetry/storage-logging.ts';

export function registerServices(container: AwilixContainer<Cradle>): void {
    container.register({
        idGenerator: asClass(CryptoIdGeneratorService, { lifetime: Lifetime.SINGLETON }),
        nameGenerator: asClass(NameGeneratorService, { lifetime: Lifetime.SINGLETON }),
        fileNameService: asClass(FileNameService, { lifetime: Lifetime.SINGLETON }),
        slugGenerator: asClass(SlugGeneratorService, { lifetime: Lifetime.SINGLETON }),
        digitsGenerator: asClass(CryptoDigitsGeneratorService, {
            lifetime: Lifetime.SINGLETON,
        }),
        applicationTokenService: asClass(ApplicationTokenService, { lifetime: Lifetime.SINGLETON }),
        authenticateApplicationTokenService: asClass(AuthenticateApplicationTokenService, {
            lifetime: Lifetime.SCOPED,
        }),
        utcDateService: asClass(UtcDateService, { lifetime: Lifetime.SINGLETON }),
        liveHealthService: asClass(LiveHealthService, { lifetime: Lifetime.SINGLETON }),
        readyHealthService: asClass(ReadyHealthService, { lifetime: Lifetime.SINGLETON }),
        databaseHealthCheck: asClass(SequelizeHealthCheckService, { lifetime: Lifetime.SINGLETON }),
        objectsHealthCheck: asFunction(
            ({ appConfig, logger }: Cradle) =>
                withStorageHealthLogging(
                    new LocalDirectoryHealthCheckService({
                        requiredVolume:
                            appConfig.NODE_ENV === 'production'
                                ? appConfig.storage.path
                                : undefined,
                        directoryPath: path.join(
                            appConfig.storage.path,
                            STORAGE_ENGINE_OBJECTS_DIRECTORY
                        ),
                    }),
                    logger.child({ category: 'storage' }),
                    'objects'
                ),
            { lifetime: Lifetime.SINGLETON }
        ),
        stagingHealthCheck: asFunction(
            ({ appConfig, logger }: Cradle) =>
                withStorageHealthLogging(
                    new LocalDirectoryHealthCheckService({
                        requiredVolume:
                            appConfig.NODE_ENV === 'production'
                                ? appConfig.storage.path
                                : undefined,
                        directoryPath: path.join(appConfig.storage.path, 'staging'),
                    }),
                    logger.child({ category: 'storage' }),
                    'staging'
                ),
            { lifetime: Lifetime.SINGLETON }
        ),
        storageLock: asClass(SequelizeStorageLockService, { lifetime: Lifetime.SCOPED }),
        // Singletons retain only configuration; both services measure current usage on every call.
        diskSpaceService: asFunction(
            ({ appConfig, logger }: Cradle) =>
                withDiskSpaceLogging(
                    new LocalDiskSpaceService({
                        storagePath: appConfig.storage.path,
                        requireVolume: appConfig.NODE_ENV === 'production',
                    }),
                    logger.child({ category: 'storage' })
                ),
            { lifetime: Lifetime.SINGLETON }
        ),
        systemQuotaService: asClass(SystemQuotaService, { lifetime: Lifetime.SINGLETON }).inject(
            (scope) => ({
                systemQuotaBytes:
                    scope.resolve<Cradle['appConfig']>('appConfig').storage.quotaBytes,
            })
        ),
        dbTransaction: asClass(SequelizeDbTransaction<Cradle>, {
            lifetime: Lifetime.SCOPED,
        }).inject((scope) => ({
            createDbTransactionScope(context: DbTransactionContext) {
                const transactionScope = scope.createScope<Cradle>();
                transactionScope.register({ dbTransactionContext: asValue(context) });
                return {
                    repositories: transactionScope.cradle,
                    dispose: () => transactionScope.dispose(),
                };
            },
        })),

        /** storage services */
        storageGeneratorService: asClass(StorageGeneratorService, { lifetime: Lifetime.SINGLETON }),
        storageHandlerService: asFunction(
            ({ appConfig, storageGeneratorService, logger }: Cradle) =>
                withStorageLogging(
                    new LocalStorageEngineService({
                        storagePath: appConfig.storage.path,
                        requireVolume: appConfig.NODE_ENV === 'production',
                        storageGeneratorService,
                    }),
                    logger.child({ category: 'storage' })
                ),
            { lifetime: Lifetime.SINGLETON }
        ),
        semaphore: asClass(Semaphore, { lifetime: Lifetime.SINGLETON }),
        uploadCreationLimiter: asClass(UploadCreationLimiter, { lifetime: Lifetime.SINGLETON }),
        uploadSessionsLock: asClass(UploadSessionsLockService, { lifetime: Lifetime.SINGLETON }),
    });
}
