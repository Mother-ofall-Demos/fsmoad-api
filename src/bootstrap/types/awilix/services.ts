import type { Cradle } from '@fastify/awilix';

import type { AuthenticateApplicationTokenService } from '../../../application/services/authenticate-application-token/authenticate-application-token.service.ts';
import type { LiveHealthService } from '../../../application/services/health/live-health.service.ts';
import type { ReadyHealthService } from '../../../application/services/health/ready-health.service.ts';
import type { UploadCreationLimiter } from '../../../application/services/uploads/upload-creation-limiter.ts';
import type { ApplicationTokenPort } from '../../../domain/ports/application-token.port.ts';
import type { SemaphorePort } from '../../../domain/ports/concurrency/semaphore.port.ts';
import type { DbTransactionPort } from '../../../domain/ports/db-transaction.port.ts';
import type { DigitsGeneratorPort } from '../../../domain/ports/digits-generator.port.ts';
import type { DiskSpacePort } from '../../../domain/ports/disk-space.port.ts';
import type { FileNamePort } from '../../../domain/ports/file-name.port.ts';
import type { HealthCheckPort } from '../../../domain/ports/health-check.port.ts';
import type { IdGeneratorPort } from '../../../domain/ports/id-generator.port.ts';
import type { NameGeneratorPort } from '../../../domain/ports/name-generator.port.ts';
import type { SlugGeneratorPort } from '../../../domain/ports/slug-generator.port.ts';
import type { StorageGeneratorPort } from '../../../domain/ports/storage/generator.port.ts';
import type { StorageEnginePort } from '../../../domain/ports/storage/handler.port.ts';
import type { StorageLockPort } from '../../../domain/ports/storage-lock.port.ts';
import type { SystemQuotaPort } from '../../../domain/ports/system-quota.port.ts';
import type { UploadSessionsLockPort } from '../../../domain/ports/upload-sessions-lock.port.ts';
import type { UtcDatePort } from '../../../domain/ports/utc-date.port.ts';

export interface ServicesCradle {
    /** Concurrency-related services */
    semaphore: SemaphorePort;
    uploadCreationLimiter: UploadCreationLimiter;

    idGenerator: IdGeneratorPort;
    nameGenerator: NameGeneratorPort;
    fileNameService: FileNamePort;
    slugGenerator: SlugGeneratorPort;
    digitsGenerator: DigitsGeneratorPort;
    applicationTokenService: ApplicationTokenPort;
    authenticateApplicationTokenService: AuthenticateApplicationTokenService;
    utcDateService: UtcDatePort;
    liveHealthService: LiveHealthService;
    readyHealthService: ReadyHealthService;
    databaseHealthCheck: HealthCheckPort;
    objectsHealthCheck: HealthCheckPort;
    stagingHealthCheck: HealthCheckPort;
    diskSpaceService: DiskSpacePort;
    systemQuotaService: SystemQuotaPort;
    storageLock: StorageLockPort;
    /** Use-case constructors narrow callback dependencies to their own port interfaces. */
    dbTransaction: DbTransactionPort<Cradle>;

    /** Storage service to generate objectIds, etc. */
    storageGeneratorService: StorageGeneratorPort;
    storageHandlerService: StorageEnginePort;
    uploadSessionsLock: UploadSessionsLockPort;
}

declare module '@fastify/awilix' {
    interface Cradle extends ServicesCradle {}
}
