import { StorageGeneratorService } from '../../../../src/application/services/storage/generator.service.ts';
import { UploadCreationLimiter } from '../../../../src/application/services/uploads/upload-creation-limiter.ts';
import { CreateUploadSessionHandler } from '../../../../src/application/use-cases/uploads/create-upload-session/create-upload-session.handler.ts';
import { createMockDbTransaction } from '../../database/db-transaction.helper.ts';
import { createMockApplicationsRepository } from '../../repositories/applications.helper.ts';
import { createMockFilesRepository } from '../../repositories/files.helper.ts';
import { createMockDigitsGenerator } from '../../services/digits-generator.helper.ts';
import { createMockIdGenerator } from '../../services/id-generator.helper.ts';
import { createMockStorageLock } from '../../services/storage-lock.helper.ts';
import { createMockUtcDateService } from '../../services/utc-date.helper.ts';
import {
    createApplicationWorkspaceData,
    createApplicationWorkspaceDependencies,
} from '../application-workspace.helper.ts';
import { createSystemQuotaFixture } from '../system-quota.helper.ts';
import { createUploadSessionRepositories } from './dependencies.helper.ts';

export function createUploadSessionData() {
    return createApplicationWorkspaceData({
        quotaBytes: 100_000_000n,
        usedBytes: 10n,
        reservedBytes: 20n,
    });
}

export function createUploadSessionHandlerFixture(maximumBytes = 100_000_000n) {
    const { application, workspace } = createUploadSessionData();
    const { applicationsRepository, workspacesRepository } = createApplicationWorkspaceDependencies(
        { application, workspace }
    );
    const transactionApplicationsRepository = createMockApplicationsRepository();
    transactionApplicationsRepository.findByIdForUpdate.mockResolvedValue(application);
    const { uploadSessionsRepository, uploadSessionFileChunksRepository } =
        createUploadSessionRepositories();
    const filesRepository = createMockFilesRepository();
    uploadSessionsRepository.insert.mockImplementation(async (_applicationId, upload) => upload);
    uploadSessionFileChunksRepository.insertMany.mockImplementation(async (chunks) => chunks);
    const { systemQuotaService, diskSpaceService } = createSystemQuotaFixture(maximumBytes);
    const digitsGenerator = createMockDigitsGenerator('1234');
    const events: string[] = [];
    const storageLock = createMockStorageLock();
    const uploadCreationLimiter = new UploadCreationLimiter();
    const dbTransaction = createMockDbTransaction(
        {
            applicationsRepository: transactionApplicationsRepository,
            uploadSessionsRepository,
            filesRepository,
            uploadSessionFileChunksRepository,
            storageLock,
            systemQuotaService,
        },
        events
    );
    let nextId = 0;
    const handler = new CreateUploadSessionHandler({
        applicationsRepository,
        workspacesRepository,
        dbTransaction,
        digitsGenerator,
        idGenerator: createMockIdGenerator(
            () => `550e8400-e29b-41d4-a716-${String(nextId++).padStart(12, '0')}`
        ),
        storageGeneratorService: new StorageGeneratorService(),
        uploadCreationLimiter,
        utcDateService: createMockUtcDateService(() => new Date('2026-12-08T10:00:00.000Z')),
    });

    return {
        handler,
        applicationsRepository,
        workspacesRepository,
        transactionApplicationsRepository,
        uploadSessionsRepository,
        filesRepository,
        uploadSessionFileChunksRepository,
        diskSpaceService,
        storageLock,
        uploadCreationLimiter,
        digitsGenerator,
        events,
    };
}
